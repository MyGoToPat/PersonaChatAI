import type { Express } from "express";
import { type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { brainProcess } from "./lib/brain";
import { DEFAULT_SYSTEM_PROMPT } from "./lib/brain";
import { directorProcess } from "./lib/director";
import { actorProcess } from "./lib/actor";
import { textToSpeech, getAvailableVoices, type OpenAIVoice } from "./lib/tts";
import { RealtimeSession } from "./lib/realtime-session";
import { z } from "zod";
import { ADMIN_DEFAULTS } from "@shared/schema";
import { detectLearningSignals, updateScores, getLearningStylePromptAddition } from "./lib/learning-detector";

// Request schemas
const processMessageSchema = z.object({
  text: z.string(),
  conversationId: z.number().optional(),
});

const updatePersonaSchema = z.object({
  name: z.string().optional(),
  systemPrompt: z.string().optional(),
  voiceId: z.string().optional(),
  voiceSpeed: z.string().optional(),
  voiceInstructions: z.string().optional(),
});

const ttsSchema = z.object({
  text: z.string(),
  voice: z.string().optional(),
  speed: z.number().optional(),
  instructions: z.string().optional(),
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Set up WebSocket server for realtime voice
  const wss = new WebSocketServer({ server: httpServer, path: '/realtime' });
  
  wss.on('connection', async (clientWs: WebSocket) => {
    console.log('[WebSocket] Client connected to /realtime');
    
    // Get persona for this session
    const userId = "default_user";
    let persona = await storage.getPersonaByUser(userId);
    
    // Create realtime session with OpenAI - ALWAYS use ADMIN_DEFAULTS as fallback
    const session = new RealtimeSession({
      voice: persona?.voiceId || ADMIN_DEFAULTS.VOICE,
      systemPrompt: persona?.systemPrompt || DEFAULT_SYSTEM_PROMPT
    });

    // Wire up session events to client
    session.onAudioDelta((chunk: string) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'audio_delta',
          data: chunk
        }));
      }
    });

    session.onTextDelta((text: string, isFinal: boolean) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'transcript_delta',
          data: text,
          isFinal
        }));
      }
    });

    session.onFunctionCall((call) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'function_call',
          name: call.name,
          id: call.id
        }));
      }
    });

    session.onError((error: string) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'error',
          message: error
        }));
      }
    });

    session.onSessionReady(() => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'session_ready'
        }));
      }
    });

    session.onResponseDone(() => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({
          type: 'response_done'
        }));
      }
    });

    // Connect to OpenAI
    try {
      await session.connect();
      console.log('[WebSocket] OpenAI Realtime session connected');
    } catch (error: any) {
      console.error('[WebSocket] Failed to connect to OpenAI:', error);
      clientWs.send(JSON.stringify({
        type: 'error',
        message: 'Failed to connect to AI service: ' + error.message
      }));
      clientWs.close();
      return;
    }

    // Handle messages from client
    clientWs.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'audio_chunk':
            // Forward audio to OpenAI
            session.sendAudioChunk(message.data);
            break;
            
          case 'commit_audio':
            // User stopped speaking
            session.commitAudio();
            break;
            
          case 'interrupt':
            // Barge-in: cancel current response
            session.interrupt();
            break;
            
          case 'text_message':
            // Send text instead of audio
            session.sendTextMessage(message.text);
            break;
            
          case 'greeting':
            // Trigger initial greeting from Pat
            session.sendGreeting();
            break;
            
          default:
            console.warn('[WebSocket] Unknown message type:', message.type);
        }
      } catch (error) {
        console.error('[WebSocket] Error parsing client message:', error);
      }
    });

    clientWs.on('close', () => {
      console.log('[WebSocket] Client disconnected');
      session.disconnect();
    });

    clientWs.on('error', (error) => {
      console.error('[WebSocket] Client error:', error);
      session.disconnect();
    });
  });

  console.log('[WebSocket] Realtime voice endpoint ready at /realtime');
  
  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Process user message through Brain → Director → Actor pipeline
  app.post("/api/message", async (req, res) => {
    try {
      const { text, conversationId } = processMessageSchema.parse(req.body);
      const userId = "default_user"; // In production, get from auth session

      // Get or create conversation
      let convId = conversationId;
      if (!convId) {
        const newConv = await storage.createConversation({
          userId,
          title: text.substring(0, 50)
        });
        convId = newConv.id;
      }

      // Get conversation history (last 10 messages for context)
      // Double-guard against Neon returning null
      const history = (await storage.getMessagesByConversation(convId)) || [];
      const recentHistory = Array.isArray(history) ? history.slice(-10).map(msg => ({
        role: msg.role,
        content: msg.content
      })) : [];

      // Get persona settings
      let persona = await storage.getPersonaByUser(userId);
      if (!persona) {
        // Create default persona - ALWAYS use ADMIN_DEFAULTS
        persona = await storage.createPersona({
          userId,
          name: "Pat",
          systemPrompt: DEFAULT_SYSTEM_PROMPT,
          voiceId: ADMIN_DEFAULTS.VOICE,
          voiceSpeed: ADMIN_DEFAULTS.SPEED,
          voiceInstructions: ADMIN_DEFAULTS.VOICE_INSTRUCTIONS,
        });
      }

      // Learning style detection and adaptation
      const visitorId = req.headers['x-visitor-id'] as string || 'default_user';
      
      let learningProfile = await storage.getUserLearningProfile(visitorId);
      if (!learningProfile) {
        learningProfile = await storage.createUserLearningProfile({
          visitorId,
          visualScore: 33,
          auditoryScore: 33,
          kinestheticScore: 33,
          totalConversations: 0,
          relationshipStage: 'new',
        });
      }

      // Detect learning signals from current message
      const detected = detectLearningSignals(text);
      if (Object.keys(detected).length > 0) {
        const newScores = updateScores({
          visual: learningProfile.visualScore,
          auditory: learningProfile.auditoryScore,
          kinesthetic: learningProfile.kinestheticScore,
        }, detected);
        
        await storage.updateUserLearningScores(visitorId, newScores);
        learningProfile = { ...learningProfile, visualScore: newScores.visual, auditoryScore: newScores.auditory, kinestheticScore: newScores.kinesthetic };
      }

      // Get learning style prompt addition
      const learningAddition = getLearningStylePromptAddition({
        visual: learningProfile.visualScore,
        auditory: learningProfile.auditoryScore,
        kinesthetic: learningProfile.kinestheticScore,
      });

      // Enhance system prompt with learning style
      const enhancedSystemPrompt = persona.systemPrompt + learningAddition;

      // Update relationship tracking
      await storage.updateUserRelationship(visitorId, text.substring(0, 50));

      // Save user message (use empty object for jsonb column to avoid JSON parse errors)
      await storage.createMessage({
        conversationId: convId,
        role: "user",
        content: text,
        directorOutput: {},
        ssml: "",
      });

      // 1. BRAIN: Generate response using OpenAI with enhanced prompt
      const brainResponse = await brainProcess(text, enhancedSystemPrompt, recentHistory);

      // 2. DIRECTOR: Apply prosody structure
      const directorOutput = directorProcess(brainResponse, convId);

      // 3. ACTOR: Convert to SSML
      const ssml = actorProcess(directorOutput);

      // Save assistant message with full pipeline data
      const assistantMessage = await storage.createMessage({
        conversationId: convId,
        role: "assistant",
        content: brainResponse,
        directorOutput: directorOutput as any,
        ssml,
      });

      res.json({
        conversationId: convId,
        message: {
          id: assistantMessage.id,
          role: assistantMessage.role,
          content: assistantMessage.content,
          directorOutput: assistantMessage.directorOutput,
          ssml: assistantMessage.ssml,
          timestamp: assistantMessage.timestamp,
        }
      });
    } catch (error: any) {
      console.error("Error processing message:", error);
      res.status(500).json({ 
        error: error.message || "Failed to process message",
        details: error.toString()
      });
    }
  });

  // Get conversation history
  app.get("/api/conversation/:id", async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const messages = await storage.getMessagesByConversation(conversationId);
      
      res.json({ messages });
    } catch (error: any) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  // Get persona settings
  app.get("/api/persona", async (req, res) => {
    try {
      const userId = "default_user"; // In production, get from auth
      let persona = await storage.getPersonaByUser(userId);
      
      if (!persona) {
        // Create default persona - ALWAYS use ADMIN_DEFAULTS
        persona = await storage.createPersona({
          userId,
          name: "Pat",
          systemPrompt: DEFAULT_SYSTEM_PROMPT,
          voiceId: ADMIN_DEFAULTS.VOICE,
          voiceSpeed: ADMIN_DEFAULTS.SPEED,
          voiceInstructions: ADMIN_DEFAULTS.VOICE_INSTRUCTIONS,
        });
      }

      res.json({ persona });
    } catch (error: any) {
      console.error("Error fetching persona:", error);
      res.status(500).json({ error: "Failed to fetch persona" });
    }
  });

  // Update persona settings
  app.patch("/api/persona/:id", async (req, res) => {
    try {
      const personaId = parseInt(req.params.id);
      const updates = updatePersonaSchema.parse(req.body);
      
      const updatedPersona = await storage.updatePersona(personaId, updates);
      
      if (!updatedPersona) {
        return res.status(404).json({ error: "Persona not found" });
      }

      res.json({ persona: updatedPersona });
    } catch (error: any) {
      console.error("Error updating persona:", error);
      res.status(500).json({ error: "Failed to update persona" });
    }
  });

  // Publish persona with current voice and speed as default
  app.post("/api/persona/:id/publish", async (req, res) => {
    try {
      const personaId = parseInt(req.params.id);
      const { voiceId, voiceSpeed } = req.body;
      
      const updatedPersona = await storage.updatePersona(personaId, {
        publishedVoiceId: voiceId,
        publishedVoiceSpeed: voiceSpeed
      });
      
      if (!updatedPersona) {
        return res.status(404).json({ error: "Persona not found" });
      }

      res.json({ persona: updatedPersona });
    } catch (error: any) {
      console.error("Error publishing persona:", error);
      res.status(500).json({ error: "Failed to publish persona" });
    }
  });

  // Get available voices
  app.get("/api/voices", (req, res) => {
    res.json({ voices: getAvailableVoices() });
  });

  // Text-to-Speech endpoint
  app.post("/api/tts", async (req, res) => {
    try {
      const { text, voice, speed, instructions } = ttsSchema.parse(req.body);
      
      const audioBuffer = await textToSpeech(text, {
        voice: voice as OpenAIVoice,
        speed,
        instructions
      });
      
      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length,
        'Cache-Control': 'no-cache'
      });
      
      res.send(audioBuffer);
    } catch (error: any) {
      console.error("TTS error:", error);
      res.status(500).json({ error: error.message || "Failed to generate speech" });
    }
  });

  return httpServer;
}
