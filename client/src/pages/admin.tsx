import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Save, RotateCcw } from 'lucide-react';
import { Link } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';

export default function Admin() {
  const { persona, updatePersona } = useStore();
  const { toast } = useToast();
  
  const { register, handleSubmit, setValue, watch } = useForm({
    defaultValues: persona
  });

  useEffect(() => {
    Object.entries(persona).forEach(([key, value]) => {
      setValue(key as any, value);
    });
  }, [persona, setValue]);

  const onSubmit = (data: any) => {
    updatePersona(data);
    toast({
      title: "Brain Updated",
      description: "Pat's system prompt and voice settings have been saved.",
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-12 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" className="rounded-full">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-display font-bold text-foreground">Pat Admin Console</h1>
              <p className="text-muted-foreground">Configure the Brain, Director, and Actor parameters.</p>
            </div>
          </div>
          <Button onClick={handleSubmit(onSubmit)} className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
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
                  <Input id="name" {...register("name")} className="bg-black/20 border-white/10" />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="systemPrompt">System Prompt</Label>
                  <Textarea 
                    id="systemPrompt" 
                    {...register("systemPrompt")} 
                    className="min-h-[400px] bg-black/20 border-white/10 font-mono text-xs leading-relaxed" 
                  />
                  <p className="text-xs text-muted-foreground">This is the exact prompt text sent to the LLM.</p>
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
                    defaultValue={[watch('voiceSpeed')]} 
                    max={2} 
                    min={0.5} 
                    step={0.1} 
                    onValueChange={(val) => setValue('voiceSpeed', val[0])}
                  />
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <Label>Base Pitch</Label>
                    <span className="text-xs text-muted-foreground">{watch('voicePitch')}</span>
                  </div>
                  <Slider 
                    defaultValue={[watch('voicePitch')]} 
                    max={1.5} 
                    min={0.5} 
                    step={0.1}
                    onValueChange={(val) => setValue('voicePitch', val[0])}
                  />
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-card border-border/50">
               <CardHeader>
                 <CardTitle className="text-sm uppercase tracking-widest text-muted-foreground">Pipeline Info</CardTitle>
               </CardHeader>
               <CardContent className="text-xs text-muted-foreground space-y-3">
                 <p><strong>Brain:</strong> Generates raw text based on the System Prompt.</p>
                 <p><strong>Director:</strong> Adds prosody tags (tone, pace, pauses) to the text.</p>
                 <p><strong>Actor:</strong> Converts structured text into SSML for the TTS engine.</p>
               </CardContent>
            </Card>
          </div>

        </form>
      </div>
    </div>
  );
}
