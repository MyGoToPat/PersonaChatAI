import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRAIN_SYSTEM_PROMPT, brainProcess } from './brain';
import { directorProcess, DirectorOutput } from './director';
import { actorProcess } from './actor';

export type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string; // The raw text
  directorOutput?: DirectorOutput; // The structured data from Director
  ssml?: string; // The final SSML from Actor
  timestamp: number;
};

export type PersonaSettings = {
  name: string;
  systemPrompt: string; // The "Brain" instructions
  voiceSpeed: number;
  voicePitch: number;
};

interface AppState {
  messages: Message[];
  persona: PersonaSettings;
  isRecording: boolean;
  isSpeaking: boolean;
  
  // Actions
  processUserMessage: (text: string) => Promise<void>;
  updatePersona: (settings: Partial<PersonaSettings>) => void;
  setRecording: (status: boolean) => void;
  setSpeaking: (status: boolean) => void;
  clearHistory: () => void;
}

const DEFAULT_PERSONA: PersonaSettings = {
  name: "Pat",
  systemPrompt: BRAIN_SYSTEM_PROMPT,
  voiceSpeed: 1.0,
  voicePitch: 1.0,
};

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      messages: [
        {
          id: 'welcome-1',
          role: 'assistant',
          content: "Hello there. I'm Pat. It's really good to meet you. What's on your mind today?",
          timestamp: Date.now(),
        }
      ],
      persona: DEFAULT_PERSONA,
      isRecording: false,
      isSpeaking: false,

      processUserMessage: async (text) => {
        const state = get();
        
        // 1. Add User Message
        set((state) => ({
          messages: [...state.messages, {
            id: Math.random().toString(36).substring(7),
            role: 'user',
            content: text,
            timestamp: Date.now(),
          }]
        }));

        state.setSpeaking(true);

        // 2. BRAIN: Generate raw response
        const brainResponse = await brainProcess(text, state.persona.systemPrompt);

        // 3. DIRECTOR: Apply prosody and structure
        const directorOutput = directorProcess(brainResponse);

        // 4. ACTOR: Convert to SSML
        const ssml = actorProcess(directorOutput);

        // 5. Store Assistant Message with full pipeline data
        set((state) => ({
          messages: [...state.messages, {
            id: Math.random().toString(36).substring(7),
            role: 'assistant',
            content: brainResponse,
            directorOutput: directorOutput,
            ssml: ssml,
            timestamp: Date.now(),
          }]
        }));

        // Simulate speaking time based on length
        const speakingTime = brainResponse.length * 50; 
        await new Promise(resolve => setTimeout(resolve, speakingTime));
        
        state.setSpeaking(false);
      },

      updatePersona: (settings) => set((state) => ({
        persona: { ...state.persona, ...settings }
      })),

      setRecording: (status) => set({ isRecording: status }),
      setSpeaking: (status) => set({ isSpeaking: status }),
      
      clearHistory: () => set({ messages: [] }),
    }),
    {
      name: 'pat-voice-storage-v2', // Version bump to clear old state structure if needed
      partialize: (state) => ({ messages: state.messages, persona: state.persona }),
    }
  )
);
