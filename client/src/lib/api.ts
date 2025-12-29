// Frontend API client for calling the backend

// Visitor ID for learning style tracking
function getVisitorId(): string {
  let id = localStorage.getItem('pat_visitor_id');
  if (!id) {
    id = 'v_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    localStorage.setItem('pat_visitor_id', id);
  }
  return id;
}

export interface DirectorOutput {
  style: {
    tone: string;
    pace: string;
    volume: string;
    voice_id: string;
  };
  segments: Array<{
    text: string;
    tone?: string;
    pace?: string;
    volume?: string;
    emphasis?: string;
    pause_ms_after: number;
  }>;
  metadata: {
    user_id: string | null;
    conversation_id: number | null;
    source_model: string;
    created_at_iso: string;
  };
}

export interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  directorOutput?: DirectorOutput;
  ssml?: string;
  timestamp: string;
}

export interface PersonaSettings {
  id: number;
  userId: string;
  name: string;
  systemPrompt: string;
  voiceId: string;
  voiceSpeed: string;
  voiceInstructions: string;
  publishedVoiceId?: string;
  publishedVoiceSpeed?: string;
}

export interface Voice {
  id: string;
  name: string;
  description: string;
}

export async function processMessage(text: string, conversationId?: number): Promise<{
  conversationId: number;
  message: Message;
}> {
  const response = await fetch('/api/message', {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'X-Visitor-Id': getVisitorId(),
    },
    body: JSON.stringify({ text, conversationId })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to process message');
  }

  return response.json();
}

export async function getConversation(id: number): Promise<{ messages: Message[] }> {
  const response = await fetch(`/api/conversation/${id}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch conversation');
  }

  return response.json();
}

export async function getPersona(): Promise<{ persona: PersonaSettings }> {
  const response = await fetch('/api/persona');
  
  if (!response.ok) {
    throw new Error('Failed to fetch persona');
  }

  return response.json();
}

export async function updatePersona(id: number, updates: Partial<Omit<PersonaSettings, 'id' | 'userId'>>): Promise<{ persona: PersonaSettings }> {
  const response = await fetch(`/api/persona/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  });

  if (!response.ok) {
    throw new Error('Failed to update persona');
  }

  return response.json();
}

export async function publishPersona(id: number, voiceId: string, voiceSpeed: string): Promise<{ persona: PersonaSettings }> {
  const response = await fetch(`/api/persona/${id}/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceId, voiceSpeed })
  });

  if (!response.ok) {
    throw new Error('Failed to publish persona');
  }

  return response.json();
}

export async function getVoices(): Promise<{ voices: Voice[] }> {
  const response = await fetch('/api/voices');
  
  if (!response.ok) {
    throw new Error('Failed to fetch voices');
  }

  return response.json();
}

export async function textToSpeech(text: string, options?: {
  voice?: string;
  speed?: number;
  instructions?: string;
}): Promise<Blob> {
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, ...options })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to generate speech' }));
    throw new Error(error.error || 'Failed to generate speech');
  }

  return response.blob();
}
