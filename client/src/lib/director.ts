export type DirectorStyle = {
  tone: 'calm' | 'warm' | 'empathetic' | 'serious' | 'excited';
  pace: 'slow' | 'medium' | 'fast';
  volume: 'soft' | 'medium' | 'loud';
  voice_id: string;
};

export type DirectorSegment = {
  text: string;
  tone?: DirectorStyle['tone'];
  pace?: DirectorStyle['pace'];
  volume?: DirectorStyle['volume'];
  emphasis?: 'none' | 'moderate' | 'strong';
  pause_ms_after: number;
};

export type DirectorOutput = {
  style: DirectorStyle;
  segments: DirectorSegment[];
  metadata: {
    user_id: string | null;
    conversation_id: string | null;
    source_model: string;
    created_at_iso: string;
  };
};

// The Director takes raw text from the Brain and structures it for the Actor
export function directorProcess(rawText: string): DirectorOutput {
  // 1. Analyze text to determine overall style (Mock logic)
  // In a real app, an LLM or sentiment analysis model would do this
  let tone: DirectorStyle['tone'] = 'calm';
  if (rawText.includes("!")) tone = 'excited';
  if (rawText.includes("sorry") || rawText.includes("hear that")) tone = 'empathetic';
  
  // 2. Segment the text (Mock logic: split by punctuation)
  // In a real app, this would be smarter about prosody boundaries
  const sentences = rawText.match(/[^.!?]+[.!?]+/g) || [rawText];
  
  const segments: DirectorSegment[] = sentences.map((sentence, index) => {
    let pause = 300;
    let emphasis: 'none' | 'moderate' | 'strong' = 'none';
    
    // Dynamic prosody rules
    if (sentence.length < 10) {
       pause = 500; // Longer pause after short, punchy sentences
       emphasis = 'moderate';
    }
    if (index === 0) {
      emphasis = 'moderate'; // Emphasize the opening
    }

    return {
      text: sentence.trim(),
      tone: undefined, // Inherit from global unless specific override needed
      pace: undefined,
      volume: undefined,
      emphasis,
      pause_ms_after: pause
    };
  });

  return {
    style: {
      tone,
      pace: 'medium',
      volume: 'medium',
      voice_id: 'pat_default'
    },
    segments,
    metadata: {
      user_id: 'user_123',
      conversation_id: 'conv_' + Date.now(),
      source_model: 'mock-gpt-4o',
      created_at_iso: new Date().toISOString()
    }
  };
}
