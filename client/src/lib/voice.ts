// Voice service - TTS via OpenAI API, STT via Web Speech API
import { textToSpeech as apiTextToSpeech } from './api';

let currentAudio: HTMLAudioElement | null = null;

// Text-to-Speech using OpenAI's gpt-4o-mini-tts
export async function speak(
  text: string, 
  options?: { voice?: string; speed?: number; instructions?: string },
  onStart?: () => void, 
  onEnd?: () => void
): Promise<void> {
  try {
    // Stop any ongoing speech
    cancelSpeech();
    
    onStart?.();
    
    // Call OpenAI TTS API via our backend
    const audioBlob = await apiTextToSpeech(text, options);
    
    // Create audio element and play
    const audioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(audioUrl);
    
    currentAudio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      currentAudio = null;
      onEnd?.();
    };
    
    currentAudio.onerror = (error) => {
      console.error('Audio playback error:', error);
      URL.revokeObjectURL(audioUrl);
      currentAudio = null;
      onEnd?.();
    };
    
    await currentAudio.play();
  } catch (error) {
    console.error('TTS error:', error);
    onEnd?.();
    throw error;
  }
}

export function cancelSpeech(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

export function isSpeaking(): boolean {
  return currentAudio !== null && !currentAudio.paused;
}

// Speech-to-Text using Web Speech API
interface SpeechRecognitionResult {
  transcript: string;
  isFinal: boolean;
}

type SpeechRecognitionCallback = (result: SpeechRecognitionResult) => void;

let recognition: any = null;
let finalTranscript = '';

export function startListening(
  onResult: SpeechRecognitionCallback,
  onEnd?: () => void,
  onError?: (error: string) => void
): boolean {
  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  
  if (!SpeechRecognition) {
    onError?.('Speech recognition not supported in this browser. Please use Chrome, Edge, or Safari.');
    return false;
  }

  try {
    finalTranscript = '';
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interimTranscript += transcript;
        }
      }
      
      onResult({ 
        transcript: finalTranscript + interimTranscript,
        isFinal: event.results[event.results.length - 1]?.isFinal || false
      });
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'not-allowed') {
        onError?.('Microphone access denied. Please allow microphone access in your browser settings.');
      } else if (event.error === 'no-speech') {
        onError?.('No speech detected. Please try again.');
      } else if (event.error === 'network') {
        onError?.('Network error. Please check your internet connection.');
      } else {
        onError?.(`Speech recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      onEnd?.();
    };

    recognition.start();
    return true;
  } catch (error) {
    console.error('Failed to start speech recognition:', error);
    onError?.('Failed to start speech recognition. Please try again.');
    return false;
  }
}

export function getFinalTranscript(): string {
  return finalTranscript.trim();
}

export function stopListening(): void {
  if (recognition) {
    recognition.stop();
    recognition = null;
  }
}
