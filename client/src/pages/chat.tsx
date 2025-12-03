import { useState, useRef, useEffect } from 'react';
import { useStore } from '@/lib/store';
import { AudioVisualizer } from '@/components/audio-visualizer';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Mic, MicOff, Settings, History, Volume2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'wouter';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import bgImage from '@assets/generated_images/background_texture_for_voice_interface.png';
import avatarImage from '@assets/generated_images/abstract_avatar_for_ai_voice_assistant.png';

export default function Chat() {
  const { messages, isRecording, isSpeaking, setRecording, processUserMessage, loadPersona, personaLoaded } = useStore();
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [inputText, setInputText] = useState("");

  // Load persona on mount
  useEffect(() => {
    if (!personaLoaded) {
      loadPersona();
    }
  }, [loadPersona, personaLoaded]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, transcriptOpen]);

  const handleToggleRecord = () => {
    if (isRecording) {
      setRecording(false);
      if (inputText.trim()) {
         handleSubmit();
      }
    } else {
      setRecording(true);
    }
  };
  
  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim()) return;
    
    const text = inputText;
    setInputText("");
    setRecording(false);
    
    await processUserMessage(text);
  };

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
           <div className="w-3 h-3 rounded-full bg-primary animate-pulse" data-testid="status-indicator" />
           <span className="font-display font-bold text-xl tracking-tight">PAT</span>
        </div>
        <div className="flex gap-4">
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
            <div className={`absolute inset-0 rounded-full bg-primary/20 blur-3xl transition-all duration-1000 ${isSpeaking ? 'scale-125 opacity-70' : 'scale-100 opacity-30'}`} />
            
            <div className="relative w-full h-full rounded-full overflow-hidden border-2 border-white/10 shadow-2xl ring-1 ring-primary/20">
              <img 
                src={avatarImage} 
                alt="Pat Avatar" 
                className="w-full h-full object-cover opacity-90"
              />
            </div>

            {isSpeaking && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full glass-panel text-xs font-medium text-primary flex items-center gap-2"
                data-testid="status-speaking"
              >
                <Volume2 className="w-3 h-3" /> Speaking
              </motion.div>
            )}
          </motion.div>

          <div className="h-24 w-full max-w-md flex items-center justify-center">
             <AudioVisualizer 
               isActive={isSpeaking || isRecording} 
               mode={isSpeaking ? 'speaking' : isRecording ? 'listening' : 'idle'} 
             />
          </div>
          
          <div className="h-24 w-full max-w-2xl text-center flex items-center justify-center px-4">
             <AnimatePresence mode="wait">
               {messages.length > 0 && (
                 <motion.p
                   key={messages[messages.length - 1].id}
                   initial={{ opacity: 0, y: 10 }}
                   animate={{ opacity: 1, y: 0 }}
                   exit={{ opacity: 0, y: -10 }}
                   className="text-lg md:text-2xl font-serif leading-relaxed text-foreground/90"
                   data-testid="text-latest-message"
                 >
                   "{messages[messages.length - 1].content}"
                 </motion.p>
               )}
             </AnimatePresence>
          </div>
        </div>

        <div className="w-full max-w-xl flex flex-col items-center gap-6">
          <form onSubmit={handleSubmit} className="w-full relative group">
             <input
               type="text"
               value={inputText}
               onChange={(e) => setInputText(e.target.value)}
               placeholder="Type to simulate voice input..."
               className="w-full bg-white/5 border border-white/10 rounded-full px-6 py-4 text-center text-lg focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50"
               data-testid="input-message"
             />
          </form>

          <Button
            size="lg"
            className={`h-20 w-20 rounded-full shadow-2xl transition-all duration-300 ${isRecording ? 'bg-destructive hover:bg-destructive/90 scale-110' : 'bg-primary hover:bg-primary/90 hover:scale-105'}`}
            onClick={handleToggleRecord}
            data-testid="button-record"
          >
            {isRecording ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
          </Button>
          <p className="text-sm text-muted-foreground uppercase tracking-widest font-medium">
            {isRecording ? "Listening..." : "Tap to Speak"}
          </p>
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
