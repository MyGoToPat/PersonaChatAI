// OpenAI tool definitions for Pat's agentic capabilities

export interface OpenAITool {
  type: "function";
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, {
      type: string;
      description: string;
    }>;
    required: string[];
  };
}

export const OPENAI_TOOLS: OpenAITool[] = [
  {
    type: "function",
    name: "web_search",
    description: "Search the internet for current, real-time information using Gemini web search. Use this tool when the user asks about current events, weather, news, stock prices, sports scores, recent happenings, or any information that requires up-to-date data from the internet. Do not use for general knowledge questions that don't require current data.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The search query to send to the web search engine. Be specific and include all necessary context for accurate results."
        }
      },
      required: ["query"]
    }
  }
];
