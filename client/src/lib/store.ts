import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
};

export type PersonaSettings = {
  name: string;
  role: string;
  coreIdentity: string;
  toneGuidelines: string;
  knowledgeBase: string;
  voiceSpeed: number;
  voicePitch: number;
};

interface AppState {
  messages: Message[];
  persona: PersonaSettings;
  isRecording: boolean;
  isSpeaking: boolean;
  
  // Actions
  addMessage: (role: 'user' | 'assistant', content: string) => void;
  updatePersona: (settings: Partial<PersonaSettings>) => void;
  setRecording: (status: boolean) => void;
  setSpeaking: (status: boolean) => void;
  clearHistory: () => void;
}

const DEFAULT_PERSONA: PersonaSettings = {
  name: "Pat",
  role: "Gold Standard Voice Companion",
  coreIdentity: "You are Pat, a highly intelligent, empathetic, and articulate AI companion. You are designed to sound truly human—engaging, dynamic, and warm. You are not a robot; you are a conversationalist.",
  toneGuidelines: "Speak with natural pacing. Use pauses (...) for thought. Vary your sentence structure. Be warm but professional. Use contractions (I'm, let's). Show empathy. If the user is excited, match that energy. If they are sad, be gentle.",
  knowledgeBase: "You have access to general knowledge but focus on being a helpful, conversation partner. You can discuss anything from philosophy to daily tasks.",
  voiceSpeed: 1.0,
  voicePitch: 1.0,
};

export const useStore = create<AppState>()(
  persist(
    (set) => ({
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

      addMessage: (role, content) => set((state) => ({
        messages: [...state.messages, {
          id: Math.random().toString(36).substring(7),
          role,
          content,
          timestamp: Date.now(),
        }]
      })),

      updatePersona: (settings) => set((state) => ({
        persona: { ...state.persona, ...settings }
      })),

      setRecording: (status) => set({ isRecording: status }),
      setSpeaking: (status) => set({ isSpeaking: status }),
      
      clearHistory: () => set({ messages: [] }),
    }),
    {
      name: 'pat-voice-storage',
      partialize: (state) => ({ messages: state.messages, persona: state.persona }), // Don't persist transient states
    }
  )
);

// Simulation helper
export const simulateResponse = async (userText: string, addMessage: any, setSpeaking: any) => {
  setSpeaking(true);
  
  // Simulate "thinking" delay based on complexity
  const thinkingTime = 1000 + Math.random() * 1500;
  await new Promise(resolve => setTimeout(resolve, thinkingTime));
  
  // Mock responses based on simple keywords (since we don't have a real LLM backend)
  let responseText = "I'm listening. Tell me more about that.";
  
  const lowerText = userText.toLowerCase();
  if (lowerText.includes('hello') || lowerText.includes('hi')) {
    responseText = "Hey! How are you feeling right now?";
  } else if (lowerText.includes('weather')) {
    responseText = "I haven't checked the window lately, but I hope it's beautiful wherever you are. Do you like rainy days or sunny ones?";
  } else if (lowerText.includes('sad') || lowerText.includes('bad')) {
    responseText = "I'm sorry to hear that you're feeling down. Do you want to talk about what happened? I'm here for you.";
  } else if (lowerText.includes('happy') || lowerText.includes('great')) {
    responseText = "That's wonderful news! I love hearing when things are going well. What's the highlight been so far?";
  } else if (lowerText.includes('who are you')) {
    responseText = "I'm Pat. Just a voice in the cloud, but I like to think I'm a pretty good listener. What about you?";
  }
  
  addMessage('assistant', responseText);
  
  // Simulate "speaking" time based on text length
  const speakingTime = responseText.length * 50; 
  await new Promise(resolve => setTimeout(resolve, speakingTime));
  setSpeaking(false);
};
