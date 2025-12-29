import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Save, Volume2, Globe, Brain } from 'lucide-react';
import { Link } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { useEffect, useState } from 'react';
import { getVoices, publishPersona, type Voice } from '@/lib/api';
import { speak, cancelSpeech } from '@/lib/voice';
import { ADMIN_DEFAULTS } from '@shared/schema';

export default function Admin() {
  const { persona, updatePersona, loadPersona, personaLoaded } = useStore();
  const { toast } = useToast();
  const [voices, setVoices] = useState<Voice[]>([]);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  
  const { register, handleSubmit, setValue, watch, reset } = useForm({
    defaultValues: {
      name: '',
      systemPrompt: '',
      voiceId: '',
      voiceSpeed: '1.0',
      voiceInstructions: '',
    }
  });

  // Load voices
  useEffect(() => {
    getVoices().then(({ voices }) => setVoices(voices)).catch(console.error);
  }, []);

  // Load persona on mount
  useEffect(() => {
    if (!personaLoaded) {
      loadPersona();
    }
  }, [loadPersona, personaLoaded]);

  // Update form when persona loads - use reset to ensure all values are set atomically
  // ALWAYS use ADMIN_DEFAULTS as fallback for consistent behavior
  useEffect(() => {
    if (persona) {
      reset({
        name: persona.name,
        systemPrompt: persona.systemPrompt,
        voiceId: persona.voiceId || ADMIN_DEFAULTS.VOICE,
        voiceSpeed: persona.voiceSpeed || ADMIN_DEFAULTS.SPEED,
        voiceInstructions: persona.voiceInstructions || ADMIN_DEFAULTS.VOICE_INSTRUCTIONS,
      });
    }
  }, [persona, reset]);

  const testVoice = async () => {
    setIsTestingVoice(true);
    const testText = `Hello! I'm ${watch('name') || 'Pat'}. This is how I'll sound during our conversations.`;
    
    try {
      await speak(
        testText,
        {
          voice: watch('voiceId'),
          speed: parseFloat(watch('voiceSpeed')),
          instructions: watch('voiceInstructions')
        },
        () => {},
        () => setIsTestingVoice(false)
      );
    } catch (error) {
      console.error('Voice test failed:', error);
      setIsTestingVoice(false);
      toast({
        title: "Voice Test Failed",
        description: "Could not play the test voice. Please check your API key.",
        variant: "destructive"
      });
    }
  };

  const stopVoiceTest = () => {
    cancelSpeech();
    setIsTestingVoice(false);
  };

  const onSubmit = async (data: any) => {
    try {
      await updatePersona(data);
      toast({
        title: "Brain Updated",
        description: "Pat's system prompt and voice settings have been saved.",
      });
    } catch (error) {
      toast({
        title: "Update Failed",
        description: "Failed to save persona settings. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handlePublish = async () => {
    if (!persona) return;
    setIsPublishing(true);
    try {
      const voiceId = watch('voiceId');
      const voiceSpeed = watch('voiceSpeed');
      await publishPersona(persona.id, voiceId, voiceSpeed);
      toast({
        title: "Published",
        description: `Pat published with voice "${voiceId}" at ${voiceSpeed}x speed. This is now your default.`,
      });
    } catch (error) {
      toast({
        title: "Publish Failed",
        description: "Failed to publish persona. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsPublishing(false);
    }
  };

  if (!persona || !personaLoaded) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading persona settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-12 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" className="rounded-full" data-testid="button-back">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-display font-bold text-foreground">Pat Admin Console</h1>
              <p className="text-muted-foreground">Configure the Brain, Director, and Actor parameters.</p>
            </div>
          </div>
          <Button onClick={handleSubmit(onSubmit)} className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90" data-testid="button-save">
            <Save className="w-4 h-4" /> Save Configuration
          </Button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          <div className="md:col-span-2 space-y-6">
            
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-primary flex items-center gap-2">
                  <Brain className="w-5 h-5" />
                  Brain (Personality & Intelligence)
                </CardTitle>
                <CardDescription>
                  The core system prompt that defines who Pat is — her personality, knowledge depth, and conversation style. This is the most important setting.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Persona Name</Label>
                  <Input id="name" {...register("name")} className="bg-black/20 border-white/10" data-testid="input-name" />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="systemPrompt">System Prompt</Label>
                    <span className="text-xs text-muted-foreground">
                      {watch('systemPrompt')?.length || 0} characters
                    </span>
                  </div>
                  <Textarea 
                    id="systemPrompt" 
                    {...register("systemPrompt")} 
                    className="min-h-[400px] bg-black/20 border-white/10 font-mono text-xs leading-relaxed"
                    placeholder="Define Pat's personality, knowledge, and conversation style..."
                    data-testid="input-system-prompt"
                  />
                </div>
              </CardContent>
            </Card>

          </div>

          <div className="space-y-6">
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-primary">3. Actor (OpenAI TTS)</CardTitle>
                <CardDescription>Voice synthesis using OpenAI's gpt-4o-mini-tts model.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Voice</Label>
                  {!personaLoaded ? (
                    <div className="h-10 bg-black/20 border border-white/10 rounded-md flex items-center px-3 text-muted-foreground text-sm">
                      Loading saved voice...
                    </div>
                  ) : (
                    <Select value={watch('voiceId')} onValueChange={(val) => setValue('voiceId', val)}>
                      <SelectTrigger className="bg-black/20 border-white/10" data-testid="select-voice">
                        <SelectValue>
                          {voices.find(v => v.id === watch('voiceId'))?.name || 'Select a voice'}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {voices.map((voice) => (
                          <SelectItem key={voice.id} value={voice.id}>
                            <div className="flex flex-col">
                              <span className="font-medium">{voice.name}</span>
                              <span className="text-xs text-muted-foreground">{voice.description}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between">
                    <Label>Speaking Rate</Label>
                    <span className="text-xs text-muted-foreground">{watch('voiceSpeed')}x</span>
                  </div>
                  <Slider 
                    value={[parseFloat(watch('voiceSpeed'))]}
                    max={2} 
                    min={0.5} 
                    step={0.1} 
                    onValueChange={(val) => setValue('voiceSpeed', val[0].toString())}
                    data-testid="slider-speed"
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="voiceInstructions">Voice Instructions</Label>
                    <span className="text-xs text-muted-foreground">
                      {watch('voiceInstructions')?.length || 0} characters
                    </span>
                  </div>
                  <Textarea 
                    id="voiceInstructions" 
                    {...register("voiceInstructions")} 
                    className="min-h-[200px] bg-black/20 border-white/10 text-sm"
                    placeholder="How should Pat's voice sound? Tone, emotion, pacing..."
                    data-testid="input-voice-instructions"
                  />
                </div>

                <Button 
                  type="button" 
                  variant="outline" 
                  className="w-full gap-2"
                  onClick={isTestingVoice ? stopVoiceTest : testVoice}
                  data-testid="button-test-voice"
                >
                  <Volume2 className="w-4 h-4" />
                  {isTestingVoice ? 'Stop Test' : 'Test Voice'}
                </Button>

                <Button 
                  type="button" 
                  variant="default"
                  className="w-full gap-2 bg-green-600 hover:bg-green-700"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  data-testid="button-publish"
                >
                  <Globe className="w-4 h-4" />
                  {isPublishing ? 'Publishing...' : 'Publish This Voice'}
                </Button>
              </CardContent>
            </Card>
            
            <Card className="bg-card/50 border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase tracking-widest text-muted-foreground">
                  How It Works
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold shrink-0">1</div>
                  <div>
                    <strong className="text-foreground">Brain</strong>
                    <p>GPT-4o generates responses using the personality prompt</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold shrink-0">2</div>
                  <div>
                    <strong className="text-foreground">Director</strong>
                    <p>Adds prosody structure (tone, pace, pauses) to the text</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold shrink-0">3</div>
                  <div>
                    <strong className="text-foreground">Actor</strong>
                    <p>OpenAI TTS speaks with the voice instructions</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

        </form>
      </div>
    </div>
  );
}
