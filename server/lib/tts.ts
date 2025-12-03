// OpenAI Text-to-Speech using gpt-4o-mini-tts model

export type OpenAIVoice = 'alloy' | 'ash' | 'ballad' | 'coral' | 'echo' | 'fable' | 'nova' | 'onyx' | 'sage' | 'shimmer' | 'verse';

export interface TTSOptions {
  voice?: OpenAIVoice;
  speed?: number;
  instructions?: string;
}

const DEFAULT_VOICE: OpenAIVoice = 'verse'; // Versatile and expressive - great for Pat

export async function textToSpeech(
  text: string,
  options: TTSOptions = {}
): Promise<Buffer> {
  const apiKey = process.env.OPENAI_API_KEY;
  
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY environment variable is not set');
  }

  const voice = options.voice || DEFAULT_VOICE;
  const speed = options.speed || 1.0;
  const instructions = options.instructions || 
    'Speak in a calm, warm, educated tone. Sound like a thoughtful conversational partner who genuinely cares. Use natural pacing with appropriate pauses. Be engaging but not over-the-top.';

  try {
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        input: text,
        voice: voice,
        response_format: 'mp3',
        speed: speed,
        instructions: instructions
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
      throw new Error(`OpenAI TTS error: ${error.error?.message || response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error('TTS error:', error);
    throw error;
  }
}

export function getAvailableVoices(): { id: OpenAIVoice; name: string; description: string }[] {
  return [
    { id: 'alloy', name: 'Alloy', description: 'Neutral and balanced' },
    { id: 'ash', name: 'Ash', description: 'Clear and precise' },
    { id: 'ballad', name: 'Ballad', description: 'Melodic and smooth' },
    { id: 'coral', name: 'Coral', description: 'Warm and friendly' },
    { id: 'echo', name: 'Echo', description: 'Deep and calm' },
    { id: 'fable', name: 'Fable', description: 'Warm and expressive' },
    { id: 'nova', name: 'Nova', description: 'Friendly and enthusiastic' },
    { id: 'onyx', name: 'Onyx', description: 'Authoritative and firm' },
    { id: 'sage', name: 'Sage', description: 'Calm and thoughtful' },
    { id: 'shimmer', name: 'Shimmer', description: 'Bright and energetic' },
    { id: 'verse', name: 'Verse', description: 'Versatile and expressive' },
  ];
}
