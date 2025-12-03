// Web search integration using Gemini for internet access

export async function searchWeb(query: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    console.warn('GEMINI_API_KEY not set - web search unavailable');
    return '';
  }

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + apiKey, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Search the web for current information about: "${query}". Provide a brief summary of the most relevant, current information.`
          }],
          role: 'user'
        }],
        tools: [{
          googleSearch: {}
        }],
        system_instruction: {
          parts: [{
            text: 'You are a web search assistant. When asked to search for information, use the Google Search tool to find current, accurate information from the web.'
          }]
        }
      })
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Gemini API error:', error);
      return '';
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || '';
  } catch (error) {
    console.error('Web search error:', error);
    return '';
  }
}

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
