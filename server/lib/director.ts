// Server-side Director - Converts raw Brain text into structured prosody JSON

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
    conversation_id: number | null;
    source_model: string;
    created_at_iso: string;
  };
};

export function directorProcess(rawText: string, conversationId?: number): DirectorOutput {
  // 1. Analyze text to determine overall style
  let tone: DirectorStyle['tone'] = 'calm';
  if (rawText.includes("!")) tone = 'excited';
  if (rawText.includes("sorry") || rawText.includes("hear that") || rawText.includes("understand")) tone = 'empathetic';
  if (rawText.includes("important") || rawText.includes("critical")) tone = 'serious';
  
  // 2. Segment the text by sentences
  const sentences = rawText.match(/[^.!?]+[.!?]+/g) || [rawText];
  
  const segments: DirectorSegment[] = sentences.map((sentence, index) => {
    let pause = 400;
    let emphasis: 'none' | 'moderate' | 'strong' = 'none';
    let segmentPace: DirectorStyle['pace'] | undefined = undefined;
    
    // Dynamic prosody rules based on content
    const trimmed = sentence.trim();
    
    // Short, punchy statements get emphasis and longer pauses
    if (trimmed.length < 20) {
       pause = 600;
       emphasis = 'moderate';
    }
    
    // First sentence gets emphasis
    if (index === 0) {
      emphasis = 'moderate';
    }
    
    // Questions get a different pace and pause
    if (trimmed.includes("?")) {
      pause = 700;
      segmentPace = 'medium';
    }
    
    // Complex sentences (longer) get slower pace
    if (trimmed.length > 100) {
      segmentPace = 'slow';
      pause = 500;
    }

    return {
      text: trimmed,
      tone: undefined, // Inherit from global unless specific override
      pace: segmentPace,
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
      user_id: 'default_user',
      conversation_id: conversationId || null,
      source_model: 'gpt-4o',
      created_at_iso: new Date().toISOString()
    }
  };
}
