import { useState, useRef, useEffect, useCallback } from 'react';
import { useStore } from '@/lib/store';
import { speak, startListening, stopListening, cancelSpeech, getFinalTranscript } from '@/lib/voice';
import { RealtimeVoiceClient } from '@/lib/realtime-voice';
import { AudioVisualizer } from '@/components/audio-visualizer';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Mic, MicOff, Settings, History, Volume2, VolumeX, X, AlertCircle, Loader2, Square, Zap, Globe, MessageSquarePlus, Keyboard } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'wouter';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { analyzeTextForAnimation } from '@/lib/text-analyzer';
import bgImage from '@assets/generated_images/background_texture_for_voice_interface.png';
import avatarImage from '@assets/generated_images/abstract_avatar_for_ai_voice_assistant.png';

export default function Chat() {
  const { messages, persona, isRecording, isSpeaking, setRecording, setSpeaking, processUserMessage, loadPersona, personaLoaded } = useStore();
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [inputText, setInputText] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const stoppedRef = useRef(false);
  
  // Realtime mode state
  const [realtimeMode, setRealtimeMode] = useState(false); // Wait for user to click Talk or Chat
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [realtimeConnecting, setRealtimeConnecting] = useState(false);
  const [realtimeTranscript, setRealtimeTranscript] = useState("");
  const [searchingWeb, setSearchingWeb] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const realtimeClientRef = useRef<RealtimeVoiceClient | null>(null);

  // Load persona on mount
  useEffect(() => {
    if (!personaLoaded) {
      loadPersona();
    }
  }, [loadPersona, personaLoaded]);

  // Scroll to bottom when messages update
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, transcriptOpen]);

  // Connect/disconnect realtime client when mode changes
  useEffect(() => {
    if (realtimeMode && !realtimeConnected && !realtimeConnecting) {
      connectRealtime();
    } else if (!realtimeMode && realtimeConnected) {
      disconnectRealtime();
    }
    
    return () => {
      if (realtimeClientRef.current) {
        realtimeClientRef.current.disconnect();
      }
    };
  }, [realtimeMode]);

  const connectRealtime = async () => {
    setRealtimeConnecting(true);
    setError(null);
    
    try {
      const client = new RealtimeVoiceClient();
      
      // Realtime transcript callback - this is Pat's live caption during voice response
      // We accumulate text as it streams in; it persists until user starts new turn
      client.onTranscript((text, isFinal) => {
        setRealtimeTranscript(prev => {
          // Append new text to accumulated transcript
          if (isFinal) {
            // On final, replace with complete transcript
            return text;
          }
          // For deltas, just use the latest text (OpenAI sends cumulative)
          return text;
        });
      });
      
      client.onSpeaking((speaking) => {
        setSpeaking(speaking);
      });
      
      client.onError((err) => {
        console.error('[RealtimeMode] Error:', err);
        setError(err);
      });
      
      client.onFunctionCall((name) => {
        if (name === 'web_search') {
          setSearchingWeb(true);
          setTimeout(() => setSearchingWeb(false), 3000);
        }
      });
      
      client.onReady(() => {
        console.log('[RealtimeMode] Session ready, sending greeting and starting listening');
        setRealtimeConnected(true);
        setRealtimeConnecting(false);
        // Trigger Pat's greeting and start listening for user
        setTimeout(async () => {
          client.sendGreeting();
          // Start listening after greeting so conversation can continue
          try {
            await client.startListening();
            setRecording(true);
            console.log('[RealtimeMode] Microphone started for duplex conversation');
          } catch (err: any) {
            console.error('[RealtimeMode] Failed to start microphone:', err);
          }
        }, 500);
      });
      
      await client.connect();
      realtimeClientRef.current = client;
    } catch (err: any) {
      console.error('[RealtimeMode] Connection failed:', err);
      setError('Failed to connect: ' + err.message);
      setRealtimeConnecting(false);
      setRealtimeMode(false);
    }
  };

  const disconnectRealtime = () => {
    if (realtimeClientRef.current) {
      realtimeClientRef.current.disconnect();
      realtimeClientRef.current = null;
    }
    setRealtimeConnected(false);
    setRecording(false);
    setSpeaking(false);
  };

  // Handler for Talk button - ensures connection and triggers greeting
  const handleTalkClick = async () => {
    setRealtimeMode(true);
    
    // If not connected and not connecting, start connection (which will trigger greeting)
    if (!realtimeConnected && !realtimeConnecting) {
      await connectRealtime();
    } else if (realtimeConnected && realtimeClientRef.current) {
      // Already connected, send greeting
      realtimeClientRef.current.sendGreeting();
    }
  };

  const handleRealtimeToggleRecord = async () => {
    if (!realtimeClientRef.current || !realtimeConnected) return;
    
    if (isRecording) {
      realtimeClientRef.current.stopListening();
      setRecording(false);
    } else {
      try {
        // Clear previous transcript when user starts new turn
        setRealtimeTranscript("");
        await realtimeClientRef.current.startListening();
        setRecording(true);
      } catch (err: any) {
        setError('Microphone access denied: ' + err.message);
      }
    }
  };

  const handleRealtimeStop = () => {
    if (realtimeClientRef.current) {
      realtimeClientRef.current.interrupt();
      // Skip commit when stopping - we're interrupting, not finishing a turn
      realtimeClientRef.current.stopListening(true);
    }
    setRecording(false);
    setSpeaking(false);
    setIsMuted(false);
  };

  const handleRealtimeMuteToggle = () => {
    if (!realtimeClientRef.current) return;
    
    if (isMuted) {
      realtimeClientRef.current.unmute();
      setIsMuted(false);
    } else {
      realtimeClientRef.current.mute();
      setIsMuted(true);
    }
  };

  const handleNewChat = async () => {
    // Clear all messages and start fresh
    useStore.getState().clearHistory();
    setRealtimeTranscript("");
    setInputText("");
    setInterimTranscript("");
    setError(null);
    
    // If in realtime mode, disconnect and reconnect to get fresh session
    if (realtimeMode && realtimeClientRef.current) {
      realtimeClientRef.current.disconnect();
      realtimeClientRef.current = null;
      setRealtimeConnected(false);
      setRecording(false);
      setSpeaking(false);
      setIsMuted(false);
      
      // Explicitly reconnect after a brief delay
      setTimeout(() => {
        if (realtimeMode) {
          connectRealtime();
        }
      }, 100);
    }
  };

  // Function to restart listening in continuous mode
  const restartListening = useCallback(() => {
    if (stoppedRef.current || isLoading) return;
    
    setError(null);
    const started = startListening(
      (result) => {
        setInterimTranscript(result.transcript);
        if (result.isFinal) {
          setInputText(result.transcript);
        }
      },
      () => {
        setRecording(false);
        const finalText = getFinalTranscript();
        if (finalText && !stoppedRef.current) {
          setInputText("");
          setInterimTranscript("");
          handleSendMessage(finalText);
        }
      },
      (errorMsg) => {
        if (errorMsg.includes('No speech detected')) {
          // Auto-restart on no-speech in continuous mode
          if (continuousMode && !stoppedRef.current) {
            setTimeout(() => restartListening(), 500);
          }
        } else {
          setError(errorMsg);
        }
        setRecording(false);
      }
    );
    
    if (started) {
      setRecording(true);
    }
  }, [continuousMode, isLoading, setRecording]);

  // Speak new assistant messages - ONLY in classic mode
  // In realtime mode, Pat's voice comes directly from OpenAI Realtime API audio stream
  const lastSpokenMessageRef = useRef<number | null>(null);
  
  useEffect(() => {
    // Skip classic TTS when in realtime mode - audio comes from OpenAI Realtime stream
    if (realtimeMode) return;
    
    if (messages.length > 0 && persona) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.role === 'assistant' && lastMessage.id !== lastSpokenMessageRef.current) {
        lastSpokenMessageRef.current = lastMessage.id;
        setSpeaking(true);
        
        speak(
          lastMessage.content,
          {
            voice: persona.voiceId || 'verse',
            speed: parseFloat(persona.voiceSpeed || '1.0'),
            instructions: persona.voiceInstructions
          },
          () => {}, // onStart
          () => {
            setSpeaking(false);
            // Auto-listen after speaking if in continuous mode and not stopped
            if (continuousMode && !stoppedRef.current) {
              setTimeout(() => restartListening(), 300);
            }
          }
        ).catch(error => {
          console.error('Speech failed:', error);
          setSpeaking(false);
        });
      }
    }
  }, [messages, persona, setSpeaking, continuousMode, restartListening, realtimeMode]);

  const handleToggleRecord = () => {
    setError(null);
    stoppedRef.current = false;
    
    if (isRecording) {
      // Stop recording
      stopListening();
      setRecording(false);
      
      // Submit whatever text we have
      const finalText = interimTranscript || inputText;
      if (finalText.trim()) {
        setInputText("");
        setInterimTranscript("");
        handleSendMessage(finalText.trim());
      }
    } else {
      // Start recording and enable continuous mode
      cancelSpeech();
      setSpeaking(false);
      setContinuousMode(true);
      
      const started = startListening(
        (result) => {
          setInterimTranscript(result.transcript);
          if (result.isFinal) {
            setInputText(result.transcript);
          }
        },
        () => {
          setRecording(false);
          const finalText = getFinalTranscript();
          if (finalText && !stoppedRef.current) {
            setInputText("");
            setInterimTranscript("");
            handleSendMessage(finalText);
          }
        },
        (errorMsg) => {
          if (errorMsg.includes('No speech detected')) {
            // Auto-restart on no-speech in continuous mode
            if (continuousMode && !stoppedRef.current) {
              setTimeout(() => restartListening(), 500);
            }
          } else {
            setError(errorMsg);
          }
          setRecording(false);
        }
      );
      
      if (started) {
        setRecording(true);
      }
    }
  };
  
  const handleStop = () => {
    stoppedRef.current = true;
    setContinuousMode(false);
    cancelSpeech();
    stopListening();
    setSpeaking(false);
    setRecording(false);
    setInterimTranscript("");
    setError(null);
  };
  
  const handleSendMessage = async (text: string) => {
    setIsLoading(true);
    cancelSpeech();
    setSpeaking(false);
    
    try {
      await processUserMessage(text);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || isLoading) return;
    
    const text = inputText;
    setInputText("");
    setInterimTranscript("");
    
    await handleSendMessage(text);
  };

  const displayText = realtimeMode 
    ? (realtimeTranscript || "")
    : (isRecording && interimTranscript ? interimTranscript : 
       (messages.length > 0 ? messages[messages.length - 1].content : ""));

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-background text-foreground font-sans">
      <div 
        className="absolute inset-0 z-0 opacity-40 pointer-events-none"
        style={{
          backgroundImage: `url(${bgImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none" />

      <header className="relative z-20 flex justify-between items-center p-6">
        <div className="flex items-center gap-2">
           <div className={`w-3 h-3 rounded-full transition-colors ${
             realtimeMode 
               ? (realtimeConnected ? 'bg-green-500' : realtimeConnecting ? 'bg-yellow-500 animate-pulse' : 'bg-red-500')
               : (isSpeaking ? 'bg-primary animate-pulse' : isLoading ? 'bg-yellow-500 animate-pulse' : 'bg-green-500')
           }`} data-testid="status-indicator" />
           <span className="font-display font-bold text-xl tracking-tight">PAT</span>
           {realtimeMode && (
             <span className={`text-xs ml-2 flex items-center gap-1 ${realtimeConnected ? 'text-green-500' : 'text-yellow-500'}`}>
               <Zap className="w-3 h-3" />
               {realtimeConnecting ? 'Connecting...' : realtimeConnected ? 'Realtime' : 'Disconnected'}
             </span>
           )}
           {searchingWeb && (
             <span className="text-xs text-blue-400 ml-2 flex items-center gap-1">
               <Globe className="w-3 h-3 animate-spin" />
               Searching web...
             </span>
           )}
           {!realtimeMode && isLoading && <span className="text-xs text-muted-foreground ml-2">Thinking...</span>}
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon" 
            className="rounded-full text-muted-foreground hover:text-primary hover:bg-white/5"
            onClick={() => setTranscriptOpen(!transcriptOpen)}
            data-testid="button-history"
          >
            <History className="w-5 h-5" />
          </Button>
          <Link href="/admin">
            <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-primary hover:bg-white/5" data-testid="button-settings">
              <Settings className="w-5 h-5" />
            </Button>
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex flex-col items-center justify-center min-h-[80vh] w-full max-w-4xl mx-auto px-4">
        
        <div className="flex flex-col items-center justify-center w-full mb-12">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1 }}
            className="relative w-64 h-64 mb-8"
          >
            <div className={`absolute inset-0 rounded-full bg-primary/20 blur-3xl transition-all duration-1000 ${isSpeaking ? 'scale-125 opacity-70' : isRecording ? 'scale-110 opacity-50' : isLoading ? 'scale-105 opacity-40' : 'scale-100 opacity-30'}`} />
            
            <motion.div 
              className="relative w-full h-full rounded-full overflow-hidden shadow-2xl"
              animate={
                isSpeaking && messages.length > 0 ? (() => {
                  const lastMsg = messages[messages.length - 1];
                  const analysis = analyzeTextForAnimation(lastMsg.content);
                  return {
                    borderWidth: [6, 6 + analysis.energy * 12, 6],
                    scale: [1, 1 + analysis.energy * 0.05, 1],
                    rotate: analysis.excitement ? [0, 2, -2, 0] : 0,
                  };
                })() : isLoading ? {
                  borderWidth: [6, 14, 6],
                  scale: [1, 1.04, 0.96, 1],
                  rotate: [0, 1, -1, 0]
                } : isRecording ? {
                  borderWidth: [6, 11, 6],
                  scale: [1, 1.03, 1],
                  rotate: [0, 1, -1, 0]
                } : {
                  borderWidth: [6, 8, 6],
                  scale: [1, 1.02, 1]
                }
              }
              transition={
                isSpeaking && messages.length > 0 ? (() => {
                  const lastMsg = messages[messages.length - 1];
                  const analysis = analyzeTextForAnimation(lastMsg.content);
                  return {
                    duration: 0.6 / analysis.rhythm,
                    repeat: Infinity,
                    repeatType: "loop" as const,
                  };
                })() : isLoading ? {
                  duration: 1.5,
                  repeat: Infinity,
                  repeatType: "loop" as const,
                } : isRecording ? {
                  duration: 1.2,
                  repeat: Infinity,
                  repeatType: "loop" as const,
                } : {
                  duration: 3,
                  repeat: Infinity,
                  repeatType: "loop" as const,
                }
              }
              style={{
                borderWidth: "6px",
                borderColor: "rgb(255 255 255 / 0.15)"
              }}
            >
              <img 
                src={avatarImage} 
                alt="Pat Avatar" 
                className="w-full h-full object-cover opacity-90"
              />
            </motion.div>

            <AnimatePresence>
              {isSpeaking && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full glass-panel text-xs font-medium text-primary flex items-center gap-2"
                  data-testid="status-speaking"
                >
                  <Volume2 className="w-3 h-3" /> Speaking
                </motion.div>
              )}
              {isRecording && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-destructive/20 border border-destructive/30 text-xs font-medium text-destructive flex items-center gap-2"
                  data-testid="status-listening"
                >
                  <Mic className="w-3 h-3 animate-pulse" /> Listening...
                </motion.div>
              )}
              {isLoading && !isSpeaking && !isRecording && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-yellow-500/20 border border-yellow-500/30 text-xs font-medium text-yellow-500 flex items-center gap-2"
                  data-testid="status-thinking"
                >
                  <Loader2 className="w-3 h-3 animate-spin" /> Thinking...
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <div className="h-24 w-full max-w-md flex items-center justify-center">
             <AudioVisualizer 
               isActive={isSpeaking || isRecording} 
               mode={isSpeaking ? 'speaking' : isRecording ? 'listening' : 'idle'}
               text={isSpeaking && messages.length > 0 ? messages[messages.length - 1].content : ''}
             />
          </div>
          
          <div className="min-h-24 w-full max-w-2xl text-center flex items-center justify-center px-4">
             <AnimatePresence mode="wait">
               {displayText && (
                 <motion.p
                   key={isRecording ? 'transcript' : messages[messages.length - 1]?.id}
                   initial={{ opacity: 0, y: 10 }}
                   animate={{ opacity: 1, y: 0 }}
                   exit={{ opacity: 0, y: -10 }}
                   className={`text-lg md:text-2xl font-serif leading-relaxed ${isRecording ? 'text-muted-foreground italic' : 'text-foreground/90'}`}
                   data-testid="text-latest-message"
                 >
                   {isRecording ? `"${displayText}"` : `"${displayText}"`}
                 </motion.p>
               )}
             </AnimatePresence>
          </div>

          {/* Error display */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex items-center gap-2 px-4 py-2 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive"
              >
                <AlertCircle className="w-4 h-4" />
                {error}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="w-full max-w-xl flex flex-col items-center gap-6">
          {!realtimeMode && (
            <form onSubmit={handleSubmit} className="w-full relative group">
               <input
                 type="text"
                 value={inputText}
                 onChange={(e) => setInputText(e.target.value)}
                 placeholder="Type a message..."
                 className="w-full bg-white/5 border border-white/10 rounded-full px-6 py-4 text-center text-lg focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50"
                 disabled={isLoading}
                 data-testid="input-message"
               />
            </form>
          )}

          <div className="flex items-center gap-4">
            {/* Mute button - only show in Talk mode when connected */}
            <AnimatePresence>
              {realtimeMode && realtimeConnected && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                >
                  <Button
                    size="lg"
                    variant="outline"
                    className={`h-14 w-14 rounded-full border-2 shadow-lg transition-all ${
                      isMuted 
                        ? 'border-yellow-500/50 bg-yellow-500/20 hover:bg-yellow-500/30 hover:border-yellow-500 text-yellow-500' 
                        : 'border-white/20 bg-white/5 hover:bg-white/10 hover:border-white/30 text-white/70'
                    }`}
                    onClick={handleRealtimeMuteToggle}
                    data-testid="button-mute"
                    title={isMuted ? "Unmute microphone" : "Mute microphone"}
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Talk button - Green */}
            <Button
              size="lg"
              onClick={handleTalkClick}
              className={`h-20 w-20 rounded-full shadow-2xl transition-all duration-300 flex items-center justify-center ${
                realtimeMode 
                  ? 'bg-green-600 hover:bg-green-700 text-white scale-110' 
                  : 'bg-white/10 hover:bg-white/20 text-white/60'
              }`}
              disabled={realtimeConnecting}
              data-testid="button-talk"
            >
              <Mic className="w-8 h-8" />
            </Button>

            {/* Chat button - Blue */}
            <Button
              size="lg"
              onClick={() => setRealtimeMode(false)}
              className={`h-16 w-16 rounded-full shadow-2xl transition-all duration-300 flex items-center justify-center ${
                !realtimeMode 
                  ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                  : 'bg-white/10 hover:bg-white/20 text-white/60'
              }`}
              data-testid="button-chat"
            >
              <Keyboard className="w-6 h-6" />
            </Button>
            
            {/* Stop button - only show in Talk mode when active */}
            <AnimatePresence>
              {realtimeMode && (isSpeaking || isRecording || (realtimeMode && realtimeConnected)) && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                >
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-14 w-14 rounded-full border-2 border-red-500/50 bg-red-500/10 hover:bg-red-500/20 hover:border-red-500 text-red-500 shadow-lg"
                    onClick={handleRealtimeStop}
                    data-testid="button-stop"
                    title="Stop conversation"
                  >
                    <Square className="w-5 h-5 fill-current" />
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Status text and New Chat button */}
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground uppercase tracking-widest font-medium">
              {realtimeMode 
                ? (realtimeConnecting ? "Connecting..." : !realtimeConnected ? "Disconnected" : isMuted ? "Muted" : isRecording ? "Listening..." : isSpeaking ? "Speaking..." : "Ready - Tap to Speak")
                : (isLoading ? "Processing..." : isRecording ? "Listening..." : isSpeaking ? "Speaking..." : continuousMode ? "Conversation Active" : "Tap to Speak")
              }
            </p>
            
            {/* New Chat button */}
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-primary"
              onClick={handleNewChat}
              data-testid="button-new-chat"
              title="Start new conversation"
            >
              <MessageSquarePlus className="w-4 h-4 mr-1" />
              New Chat
            </Button>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {transcriptOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTranscriptOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-card border-l border-border shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h2 className="font-display font-bold text-xl">Conversation & Pipeline</h2>
                <Button variant="ghost" size="icon" onClick={() => setTranscriptOpen(false)} data-testid="button-close-history">
                  <X className="w-5 h-5" />
                </Button>
              </div>
              
              <ScrollArea className="flex-1 p-6" ref={scrollRef}>
                <div className="space-y-8">
                  {messages.length === 0 && (
                    <p className="text-center text-muted-foreground">No messages yet. Start a conversation!</p>
                  )}
                  {messages.map((msg) => (
                    <div key={msg.id} className="space-y-2" data-testid={`message-${msg.id}`}>
                      <div className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                         <div className={`px-4 py-3 rounded-2xl max-w-[95%] text-sm leading-relaxed ${
                           msg.role === 'user' 
                             ? 'bg-white/10 text-foreground rounded-tr-sm' 
                             : 'bg-primary/10 text-primary-foreground rounded-tl-sm border border-primary/20'
                         }`}>
                           {msg.content}
                         </div>
                         <span className="text-[10px] text-muted-foreground px-2">
                           {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                         </span>
                      </div>

                      {msg.role === 'assistant' && msg.directorOutput && (
                        <div className="pl-4 pr-2 py-2">
                           <Tabs defaultValue="director" className="w-full">
                              <TabsList className="bg-black/20 h-8">
                                <TabsTrigger value="director" className="text-[10px] h-6" data-testid={`tab-director-${msg.id}`}>Director JSON</TabsTrigger>
                                <TabsTrigger value="actor" className="text-[10px] h-6" data-testid={`tab-actor-${msg.id}`}>Actor SSML</TabsTrigger>
                              </TabsList>
                              <TabsContent value="director" className="mt-2">
                                <pre className="text-[10px] bg-black/40 p-2 rounded border border-white/5 overflow-auto max-h-40 font-mono text-muted-foreground" data-testid={`director-output-${msg.id}`}>
                                  {JSON.stringify(msg.directorOutput, null, 2)}
                                </pre>
                              </TabsContent>
                              <TabsContent value="actor" className="mt-2">
                                <pre className="text-[10px] bg-black/40 p-2 rounded border border-white/5 overflow-auto max-h-40 font-mono text-muted-foreground text-wrap break-all" data-testid={`ssml-output-${msg.id}`}>
                                  {msg.ssml}
                                </pre>
                              </TabsContent>
                           </Tabs>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
