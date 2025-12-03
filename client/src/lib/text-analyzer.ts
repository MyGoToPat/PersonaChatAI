// Analyze text to extract animation parameters based on content, emotion, and inflection

export interface TextAnimation {
  energy: number; // 0-1: intensity of animation
  rhythm: number; // 0.3-1.5: speed multiplier
  emphasis: number[]; // positions of emphasized words
  excitement: boolean; // exclamation mark or all caps
  pause: boolean; // period or ellipsis
}

export function analyzeTextForAnimation(text: string): TextAnimation {
  if (!text) {
    return { energy: 0, rhythm: 1, emphasis: [], excitement: false, pause: false };
  }

  // Detect exclamation marks for high energy
  const exclamationCount = (text.match(/!/g) || []).length;
  const excitement = exclamationCount > 0 || /[A-Z]{3,}/.test(text);

  // Detect question marks for rising intonation
  const questionCount = (text.match(/\?/g) || []).length;
  
  // Detect ellipsis for pauses/hesitation
  const pause = /\.\.\.|—|—/.test(text);

  // Count words for pacing
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;

  // Detect emphasized patterns (caps, repeat punctuation)
  const emphasis: number[] = [];
  words.forEach((word, idx) => {
    if (word === word.toUpperCase() && word.length > 2) {
      emphasis.push(idx);
    }
  });

  // Calculate energy based on:
  // - Punctuation intensity
  // - Word intensity (longer sentences = more sustained energy)
  // - Emotion markers
  let energy = 0.3; // baseline

  if (excitement) energy = Math.min(1, energy + 0.5);
  if (questionCount > 0) energy = Math.min(1, energy + 0.2);
  if (wordCount > 20) energy = Math.min(1, energy + 0.3);
  if (wordCount < 5) energy = Math.min(1, energy + 0.2); // short energetic phrases

  // Detect emphatic words
  const emphatic = [
    'absolutely', 'definitely', 'really', 'truly', 'extremely', 'incredibly',
    'important', 'critical', 'vital', 'essential', 'profound', 'significant',
    'love', 'amazing', 'wonderful', 'incredible', 'fantastic', 'excellent'
  ];
  const hasEmphatic = emphatic.some(word => text.toLowerCase().includes(word));
  if (hasEmphatic) energy = Math.min(1, energy + 0.2);

  // Rhythm based on word count and punctuation
  let rhythm = 1;
  if (wordCount < 10) rhythm = 0.7; // quick bursts
  else if (wordCount > 30) rhythm = 1.3; // longer flowing speech
  else rhythm = Math.max(0.3, Math.min(1.5, 1 + (wordCount - 15) / 30));

  // Slow down for pauses
  if (pause) rhythm *= 0.8;

  return {
    energy: Math.max(0, Math.min(1, energy)),
    rhythm: Math.max(0.3, Math.min(1.5, rhythm)),
    emphasis,
    excitement: excitement || questionCount > 0,
    pause
  };
}

// Generate animated bars data based on text analysis
export function generateAudioBars(text: string, barCount: number = 12): number[] {
  const analysis = analyzeTextForAnimation(text);
  const bars: number[] = [];

  for (let i = 0; i < barCount; i++) {
    // Base height from energy
    let height = 15 + analysis.energy * 50;

    // Add variation from word emphasis positions
    if (analysis.emphasis.includes(Math.floor((i / barCount) * (analysis.emphasis.length + 1)))) {
      height *= 1.5;
    }

    // Sine wave for natural audio-like variation
    const wavePos = (i / barCount) * Math.PI * 2;
    height += Math.sin(wavePos) * 15;

    // Random jitter for naturalism
    height += (Math.random() - 0.5) * 10 * analysis.energy;

    bars.push(Math.max(10, Math.min(80, height)));
  }

  return bars;
}
