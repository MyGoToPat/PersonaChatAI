import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Save } from 'lucide-react';
import { Link } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';

export default function Admin() {
  const { persona, updatePersona, loadPersona, personaLoaded } = useStore();
  const { toast } = useToast();
  
  const { register, handleSubmit, setValue, watch } = useForm({
    defaultValues: {
      name: '',
      systemPrompt: '',
      voiceSpeed: '1.0',
      voicePitch: '1.0',
    }
  });

  // Load persona on mount
  useEffect(() => {
    if (!personaLoaded) {
      loadPersona();
    }
  }, [loadPersona, personaLoaded]);

  // Update form when persona loads
  useEffect(() => {
    if (persona) {
      setValue('name', persona.name);
      setValue('systemPrompt', persona.systemPrompt);
      setValue('voiceSpeed', persona.voiceSpeed);
      setValue('voicePitch', persona.voicePitch);
    }
  }, [persona, setValue]);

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
                <CardTitle className="text-primary">1. Brain (LLM)</CardTitle>
                <CardDescription>The core System Prompt that defines the persona and rules.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Persona Name</Label>
                  <Input id="name" {...register("name")} className="bg-black/20 border-white/10" data-testid="input-name" />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="systemPrompt">System Prompt</Label>
                  <Textarea 
                    id="systemPrompt" 
                    {...register("systemPrompt")} 
                    className="min-h-[400px] bg-black/20 border-white/10 font-mono text-xs leading-relaxed"
                    data-testid="input-system-prompt"
                  />
                  <p className="text-xs text-muted-foreground">This is the exact prompt text sent to the LLM (GPT-4o).</p>
                </div>
              </CardContent>
            </Card>

          </div>

          <div className="space-y-6">
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-primary">3. Actor (TTS)</CardTitle>
                <CardDescription>Global audio rendering settings.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <Label>Base Speaking Rate</Label>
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
                
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <Label>Base Pitch</Label>
                    <span className="text-xs text-muted-foreground">{watch('voicePitch')}</span>
                  </div>
                  <Slider 
                    value={[parseFloat(watch('voicePitch'))]}
                    max={1.5} 
                    min={0.5} 
                    step={0.1}
                    onValueChange={(val) => setValue('voicePitch', val[0].toString())}
                    data-testid="slider-pitch"
                  />
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-card border-border/50">
               <CardHeader>
                 <CardTitle className="text-sm uppercase tracking-widest text-muted-foreground">Pipeline Info</CardTitle>
               </CardHeader>
               <CardContent className="text-xs text-muted-foreground space-y-3">
                 <p><strong>Brain:</strong> Generates raw text using OpenAI GPT-4o based on the System Prompt.</p>
                 <p><strong>Director:</strong> Adds prosody tags (tone, pace, pauses) to structure the text.</p>
                 <p><strong>Actor:</strong> Converts structured text into SSML for TTS engines.</p>
               </CardContent>
            </Card>
          </div>

        </form>
      </div>
    </div>
  );
}
