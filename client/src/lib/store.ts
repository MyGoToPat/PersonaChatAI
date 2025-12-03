import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { processMessage as apiProcessMessage, getPersona, updatePersona as apiUpdatePersona, type Message, type PersonaSettings } from './api';

interface AppState {
  messages: Message[];
  persona: PersonaSettings | null;
  personaLoaded: boolean;
  conversationId: number | null;
  isRecording: boolean;
  isSpeaking: boolean;
  
  // Actions
  loadPersona: () => Promise<void>;
  processUserMessage: (text: string) => Promise<void>;
  updatePersona: (updates: Partial<Omit<PersonaSettings, 'id' | 'userId'>>) => Promise<void>;
  setRecording: (status: boolean) => void;
  setSpeaking: (status: boolean) => void;
  clearHistory: () => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      messages: [],
      persona: null,
      personaLoaded: false,
      conversationId: null,
      isRecording: false,
      isSpeaking: false,

      loadPersona: async () => {
        try {
          const { persona } = await getPersona();
          set({ persona, personaLoaded: true });
        } catch (error) {
          console.error('Failed to load persona:', error);
        }
      },

      processUserMessage: async (text) => {
        const state = get();
        
        // Add user message optimistically
        const tempUserMessage: Message = {
          id: Date.now(),
          role: 'user',
          content: text,
          timestamp: new Date().toISOString(),
        };
        
        set((state) => ({
          messages: [...state.messages, tempUserMessage]
        }));

        set({ isSpeaking: true });

        try {
          // Call backend API
          const result = await apiProcessMessage(text, state.conversationId || undefined);
          
          // Update conversation ID if new
          if (!state.conversationId) {
            set({ conversationId: result.conversationId });
          }

          // Replace temp message with real one and add assistant response
          set((state) => ({
            messages: [
              ...state.messages.filter(m => m.id !== tempUserMessage.id),
              { ...tempUserMessage, id: tempUserMessage.id - 1 }, // Keep user message
              result.message // Add assistant message from API
            ]
          }));

          // Simulate speaking time based on content length
          const speakingTime = result.message.content.length * 50;
          await new Promise(resolve => setTimeout(resolve, speakingTime));
          
        } catch (error: any) {
          console.error('Failed to process message:', error);
          
          // Add error message
          set((state) => ({
            messages: [...state.messages, {
              id: Date.now() + 1,
              role: 'assistant',
              content: `I'm having trouble connecting right now. ${error.message || 'Please make sure your OpenAI API key is configured.'}`,
              timestamp: new Date().toISOString(),
            }]
          }));
        } finally {
          set({ isSpeaking: false });
        }
      },

      updatePersona: async (updates) => {
        const state = get();
        if (!state.persona) return;

        try {
          const { persona } = await apiUpdatePersona(state.persona.id, updates);
          set({ persona });
        } catch (error) {
          console.error('Failed to update persona:', error);
          throw error;
        }
      },

      setRecording: (status) => set({ isRecording: status }),
      setSpeaking: (status) => set({ isSpeaking: status }),
      
      clearHistory: () => set({ messages: [], conversationId: null }),
    }),
    {
      name: 'pat-voice-storage-v3',
      partialize: (state) => ({ 
        conversationId: state.conversationId,
      }),
    }
  )
);
