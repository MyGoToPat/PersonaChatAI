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

  // Update form when store changes (if accessed directly)
  useEffect(() => {
    Object.entries(persona).forEach(([key, value]) => {
      setValue(key as any, value);
    });
  }, [persona, setValue]);

  const onSubmit = (data: any) => {
    updatePersona(data);
    toast({
      title: "Persona Updated",
      description: "Pat's personality settings have been saved.",
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-12 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" className="rounded-full">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-display font-bold text-foreground">Admin Console</h1>
              <p className="text-muted-foreground">Configure Pat's identity and voice behavior</p>
            </div>
          </div>
          <Button onClick={handleSubmit(onSubmit)} className="gap-2">
            <Save className="w-4 h-4" /> Save Changes
          </Button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Main Settings Column */}
          <div className="md:col-span-2 space-y-6">
            
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle>Core Identity</CardTitle>
                <CardDescription>Define who Pat is and their primary purpose.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input id="name" {...register("name")} className="bg-black/20 border-white/10" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Input id="role" {...register("role")} className="bg-black/20 border-white/10" />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="coreIdentity">System Prompt / Identity</Label>
                  <Textarea 
                    id="coreIdentity" 
                    {...register("coreIdentity")} 
                    className="min-h-[150px] bg-black/20 border-white/10 font-mono text-sm" 
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle>Behavioral Guidelines</CardTitle>
                <CardDescription>Instructions for tone, pacing, and emotional intelligence.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="toneGuidelines">Tone & Style</Label>
                  <Textarea 
                    id="toneGuidelines" 
                    {...register("toneGuidelines")} 
                    className="min-h-[150px] bg-black/20 border-white/10 font-mono text-sm" 
                  />
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="knowledgeBase">Knowledge & Context</Label>
                  <Textarea 
                    id="knowledgeBase" 
                    {...register("knowledgeBase")} 
                    className="min-h-[100px] bg-black/20 border-white/10 font-mono text-sm" 
                  />
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Sidebar Settings */}
          <div className="space-y-6">
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle>Voice Synthesis</CardTitle>
                <CardDescription>Adjust audio output parameters.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <Label>Speaking Rate</Label>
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
                    <Label>Pitch</Label>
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

                <div className="pt-4 border-t border-white/5">
                   <Button variant="outline" className="w-full" type="button" onClick={() => updatePersona({ voiceSpeed: 1.0, voicePitch: 1.0 })}>
                     <RotateCcw className="w-4 h-4 mr-2" /> Reset Audio
                   </Button>
                </div>
              </CardContent>
            </Card>
            
            <Card className="bg-card border-border/50">
               <CardHeader>
                 <CardTitle className="text-sm uppercase tracking-widest text-muted-foreground">Tips</CardTitle>
               </CardHeader>
               <CardContent className="text-sm text-muted-foreground space-y-2">
                 <p>• Use ellipsis (...) to create natural pauses.</p>
                 <p>• Explicitly instruct Pat to be "warm" or "concise".</p>
                 <p>• The System Prompt is the single most important factor in personality.</p>
               </CardContent>
            </Card>
          </div>

        </form>
      </div>
    </div>
  );
}
