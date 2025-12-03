// Web search integration using Gemini for internet access
// This is the ONLY web search function - called by tool-handler.ts when OpenAI requests web_search

/**
 * Perform a web search using Gemini's Google Search integration
 * @param query - The search query to execute
 * @returns The search results as a formatted string
 * @throws Error if GEMINI_API_KEY is missing or if the API call fails
 */
export async function geminiWebSearch(query: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set - web search unavailable');
  }

  console.log('[WebSearch] Searching for:', query);

  const requestBody = {
    contents: [{
      parts: [{
        text: `Search the web for current information about: "${query}". Provide a brief summary of the most relevant, current information.`
      }],
      role: 'user'
    }],
    tools: [{
      google_search: {}
    }],
    system_instruction: {
      parts: [{
        text: 'You are a web search assistant. When asked to search for information, use the Google Search tool to find current, accurate information from the web.'
      }]
    }
  };

  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + apiKey, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error('[WebSearch] Gemini API error:', JSON.stringify(errorData, null, 2));
    throw new Error(`Gemini API returned ${response.status}: ${errorData?.error?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  console.log('[WebSearch] Response received, candidates:', data.candidates?.length || 0);
  
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!text) {
    throw new Error('Gemini returned empty response');
  }
  
  console.log('[WebSearch] Got result:', text.substring(0, 100) + '...');
  return text;
}

// Alias for backward compatibility with classic mode
export const searchWeb = geminiWebSearch;

export function needsInternetAccess(userInput: string): boolean {
  const internetKeywords = [
    'weather',
    'current',
    'today',
    'news',
    'recent',
    'latest',
    'now',
    'right now',
    'stock',
    'price',
    'live',
    'real time',
    'real-time',
    'update',
    'happening',
    'what\'s',
    'what is',
    'how many people',
    'how much',
    'current events',
    'breaking',
    'score',
    'score',
    'trending',
    'viral',
    'top stories'
  ];

  const lowerInput = userInput.toLowerCase();
  return internetKeywords.some(keyword => lowerInput.includes(keyword));
}
