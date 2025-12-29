// OpenAI Realtime API Session Manager
// Full-duplex audio streaming with tool calling support

import WebSocket from 'ws';
import { OPENAI_TOOLS } from './tools';
import { handleToolCall, type ToolCall } from './tool-handler';
import { DEFAULT_SYSTEM_PROMPT } from './brain';
import { ADMIN_DEFAULTS } from '@shared/schema';

// Valid OpenAI Realtime API voices - will fall back to ADMIN_DEFAULTS.VOICE if invalid
const VALID_REALTIME_VOICES = ['alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse', 'marin', 'cedar'];

// Validate and sanitize voice - returns ADMIN_DEFAULTS.VOICE if invalid
function sanitizeVoice(voice: string | undefined): string {
  if (!voice || !VALID_REALTIME_VOICES.includes(voice.toLowerCase())) {
    console.log(`[RealtimeSession] Invalid voice "${voice}", using admin default: ${ADMIN_DEFAULTS.VOICE}`);
    return ADMIN_DEFAULTS.VOICE;
  }
  return voice.toLowerCase();
}

export interface RealtimeSessionConfig {
  voice?: string;
  systemPrompt?: string;
}

export type AudioDeltaCallback = (chunk: string) => void;
export type TextDeltaCallback = (text: string, isFinal: boolean) => void;
export type FunctionCallCallback = (call: ToolCall) => void;
export type ErrorCallback = (error: string) => void;
export type SessionReadyCallback = () => void;
export type ResponseDoneCallback = () => void;

export class RealtimeSession {
  private ws: WebSocket | null = null;
  private config: RealtimeSessionConfig;
  private isConnected = false;
  private pendingToolCalls: Map<string, ToolCall> = new Map();
  private audioStarted = false; // Track if we've started receiving audio (for logging)
  private hasActiveResponse = false; // Track if there's an active response (for safe interrupt)

  private onAudioDeltaCallback: AudioDeltaCallback | null = null;
  private onTextDeltaCallback: TextDeltaCallback | null = null;
  private onFunctionCallCallback: FunctionCallCallback | null = null;
  private onErrorCallback: ErrorCallback | null = null;
  private onSessionReadyCallback: SessionReadyCallback | null = null;
  private onResponseDoneCallback: ResponseDoneCallback | null = null;

  constructor(config: RealtimeSessionConfig = {}) {
    this.config = {
      voice: sanitizeVoice(config.voice),
      systemPrompt: config.systemPrompt || DEFAULT_SYSTEM_PROMPT
    };
    console.log(`[RealtimeSession] Initialized with voice: ${this.config.voice}`);
  }

  async connect(): Promise<void> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is not set');
    }

    return new Promise((resolve, reject) => {
      console.log('[RealtimeSession] Connecting to OpenAI Realtime API...');

      const url = 'wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17';
      
      this.ws = new WebSocket(url, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'OpenAI-Beta': 'realtime=v1'
        }
      });

      this.ws.on('open', () => {
        console.log('[RealtimeSession] WebSocket connected, configuring session...');
        this.isConnected = true;
        this.configureSession();
        resolve();
      });

      this.ws.on('message', (data: WebSocket.RawData) => {
        this.handleMessage(data);
      });

      this.ws.on('error', (error) => {
        console.error('[RealtimeSession] WebSocket error:', error);
        this.onErrorCallback?.(`WebSocket error: ${error.message}`);
        reject(error);
      });

      this.ws.on('close', (code, reason) => {
        console.log(`[RealtimeSession] WebSocket closed: ${code} - ${reason}`);
        this.isConnected = false;
      });
    });
  }

  private configureSession(): void {
    if (!this.ws || !this.isConnected) return;

    // Configure OpenAI Realtime session
    // Audio format: PCM16 at 24kHz mono (OpenAI's default for Realtime API)
    // Client AudioContext is created at 24kHz to match
    const sessionConfig = {
      type: 'session.update',
      session: {
        modalities: ['audio', 'text'],
        voice: this.config.voice,
        instructions: this.config.systemPrompt,
        // PCM16 format: 16-bit signed integers, 24kHz, mono
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        input_audio_transcription: {
          model: 'whisper-1'
        },
        // Voice Activity Detection config - lower silence_duration_ms for faster response start
        // 300ms silence triggers response (reduced from 500ms for snappier conversation)
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 300
        },
        tools: OPENAI_TOOLS.map(tool => ({
          type: tool.type,
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters
        })),
        tool_choice: 'auto'
      }
    };

    console.log('[RealtimeSession] Sending session config with tools:', OPENAI_TOOLS.map(t => t.name));
    this.ws.send(JSON.stringify(sessionConfig));
  }

  private handleMessage(data: WebSocket.RawData): void {
    try {
      const event = JSON.parse(data.toString());
      
      switch (event.type) {
        case 'session.created':
          console.log('[RealtimeSession] Session created successfully');
          break;

        case 'session.updated':
          console.log('[RealtimeSession] Session updated, ready for audio');
          this.onSessionReadyCallback?.();
          break;

        case 'response.audio.delta':
          if (event.delta) {
            this.hasActiveResponse = true;
            // First audio chunk triggers this log - subsequent chunks are silent for performance
            if (!this.audioStarted) {
              console.log('[Realtime] First audio delta received - streaming voice response');
              this.audioStarted = true;
            }
            this.onAudioDeltaCallback?.(event.delta);
          }
          break;

        case 'response.audio_transcript.delta':
          if (event.delta) {
            this.onTextDeltaCallback?.(event.delta, false);
          }
          break;

        case 'response.audio_transcript.done':
          if (event.transcript) {
            this.onTextDeltaCallback?.(event.transcript, true);
          }
          break;

        case 'conversation.item.input_audio_transcription.completed':
          console.log('[RealtimeSession] User transcript:', event.transcript);
          break;

        case 'response.function_call_arguments.delta':
          break;

        case 'response.function_call_arguments.done':
          this.handleFunctionCall(event);
          break;

        case 'response.output_item.done':
          if (event.item?.type === 'function_call') {
            console.log('[RealtimeSession] Function call item completed:', event.item.name);
          }
          break;

        case 'response.done':
          console.log('[RealtimeSession] Response completed');
          this.hasActiveResponse = false;
          this.onResponseDoneCallback?.();
          break;

        case 'error':
          console.error('[RealtimeSession] API error:', event.error);
          this.onErrorCallback?.(event.error?.message || 'Unknown API error');
          break;

        case 'input_audio_buffer.speech_started':
          console.log('[RealtimeSession] User started speaking');
          break;

        case 'input_audio_buffer.speech_stopped':
          console.log('[RealtimeSession] User stopped speaking');
          break;

        case 'input_audio_buffer.committed':
          console.log('[RealtimeSession] Audio buffer committed');
          break;

        case 'response.created':
          // Reset audio tracking for new response
          this.audioStarted = false;
          break;
          
        case 'response.output_item.added':
        case 'response.content_part.added':
        case 'response.content_part.done':
        case 'response.audio.done':
        case 'conversation.item.created':
        case 'rate_limits.updated':
          break;

        default:
          if (event.type) {
            console.log('[RealtimeSession] Unhandled event type:', event.type);
          }
      }
    } catch (error) {
      console.error('[RealtimeSession] Failed to parse message:', error);
    }
  }

  // Handle function calls from OpenAI - routes to tool-handler.ts
  // This is how OpenAI requests web_search via Gemini
  private async handleFunctionCall(event: any): Promise<void> {
    const callId = event.call_id;
    const name = event.name;
    const args = event.arguments;

    console.log(`[Realtime] Tool call received: ${name}(${args})`);

    const toolCall: ToolCall = {
      id: callId,
      name: name,
      arguments: args
    };

    // Notify frontend that a tool is being called
    this.onFunctionCallCallback?.(toolCall);

    try {
      const result = await handleToolCall(toolCall);
      console.log(`[Realtime] Tool call completed: ${name} - sending result to OpenAI`);
      this.sendToolResult(callId, result.result);
    } catch (error: any) {
      console.error(`[Realtime] Tool execution failed for ${name}:`, error);
      this.sendToolResult(callId, `Tool execution failed: ${error.message}`);
    }
  }

  // Send initial greeting trigger - dynamic time-aware greeting
  sendGreeting(): void {
    if (!this.ws || !this.isConnected) return;

    const hour = new Date().getHours();
    let timeContext = 'afternoon';
    if (hour >= 5 && hour < 12) timeContext = 'morning';
    else if (hour >= 12 && hour < 17) timeContext = 'afternoon';
    else if (hour >= 17 && hour < 21) timeContext = 'evening';
    else timeContext = 'night';

    const greetingInstruction = `Greet the user warmly with a brief, natural ${timeContext} opener.
Keep it to 1-2 short sentences maximum.
Sound like a friend, not a service agent.
Examples of good greetings:
- "Hey! What's on your mind?"
- "Morning! What are we diving into today?"
- "Hey there! What can I help with?"
Do NOT say "Great to see you!" or any robotic service phrases.
Be warm, brief, and natural.`;

    const responseEvent = {
      type: 'response.create',
      response: {
        modalities: ['text', 'audio'],
        instructions: greetingInstruction
      }
    };

    this.ws.send(JSON.stringify(responseEvent));
    console.log('[RealtimeSession] Dynamic greeting triggered');
  }

  sendAudioChunk(base64Audio: string): void {
    if (!this.ws || !this.isConnected) {
      console.warn('[RealtimeSession] Cannot send audio: not connected');
      return;
    }

    const event = {
      type: 'input_audio_buffer.append',
      audio: base64Audio
    };

    this.ws.send(JSON.stringify(event));
  }

  commitAudio(): void {
    if (!this.ws || !this.isConnected) return;

    const event = {
      type: 'input_audio_buffer.commit'
    };

    console.log('[RealtimeSession] Committing audio buffer');
    this.ws.send(JSON.stringify(event));

    const responseEvent = {
      type: 'response.create'
    };
    this.ws.send(JSON.stringify(responseEvent));
  }

  sendToolResult(callId: string, result: string): void {
    if (!this.ws || !this.isConnected) return;

    const itemEvent = {
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: callId,
        output: result
      }
    };

    console.log('[RealtimeSession] Sending tool result for call:', callId);
    this.ws.send(JSON.stringify(itemEvent));

    const responseEvent = {
      type: 'response.create'
    };
    this.ws.send(JSON.stringify(responseEvent));
  }

  interrupt(): void {
    if (!this.ws || !this.isConnected) return;

    // Only send cancel if there's an active response to prevent "no active response" errors
    if (!this.hasActiveResponse) {
      console.log('[RealtimeSession] Interrupt called but no active response - skipping');
      return;
    }

    const event = {
      type: 'response.cancel'
    };

    console.log('[RealtimeSession] Cancelling current response (barge-in)');
    this.ws.send(JSON.stringify(event));
    this.hasActiveResponse = false;
  }

  sendTextMessage(text: string): void {
    if (!this.ws || !this.isConnected) return;

    const itemEvent = {
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{
          type: 'input_text',
          text: text
        }]
      }
    };

    this.ws.send(JSON.stringify(itemEvent));

    const responseEvent = {
      type: 'response.create'
    };
    this.ws.send(JSON.stringify(responseEvent));
  }

  disconnect(): void {
    if (this.ws) {
      console.log('[RealtimeSession] Disconnecting...');
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  onAudioDelta(callback: AudioDeltaCallback): void {
    this.onAudioDeltaCallback = callback;
  }

  onTextDelta(callback: TextDeltaCallback): void {
    this.onTextDeltaCallback = callback;
  }

  onFunctionCall(callback: FunctionCallCallback): void {
    this.onFunctionCallCallback = callback;
  }

  onError(callback: ErrorCallback): void {
    this.onErrorCallback = callback;
  }

  onSessionReady(callback: SessionReadyCallback): void {
    this.onSessionReadyCallback = callback;
  }

  onResponseDone(callback: ResponseDoneCallback): void {
    this.onResponseDoneCallback = callback;
  }

  get connected(): boolean {
    return this.isConnected;
  }
}
