// Tool handler for routing OpenAI function calls to appropriate handlers
// This is used by realtime-session.ts when OpenAI requests a tool call
import { geminiWebSearch } from './web-search';

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ToolResult {
  name: string;
  result: string;
}

/**
 * Handle a tool call from OpenAI Realtime API
 * Routes the call to the appropriate handler and returns the result
 */
export async function handleToolCall(call: ToolCall): Promise<ToolResult> {
  console.log(`[ToolHandler] Processing tool call: ${call.name}`);
  
  let args: Record<string, any> = {};
  try {
    args = typeof call.arguments === 'string' 
      ? JSON.parse(call.arguments) 
      : call.arguments || {};
  } catch (error) {
    console.error('[ToolHandler] Failed to parse tool arguments:', call.arguments, error);
  }

  switch (call.name) {
    case 'web_search': {
      const query = args.query || '';
      console.log('[ToolHandler] Executing web_search with query:', query);
      
      try {
        const resultText = await geminiWebSearch(query);
        console.log('[ToolHandler] web_search completed, result length:', resultText.length);
        return {
          name: 'web_search',
          result: resultText
        };
      } catch (err: any) {
        console.error('[ToolHandler] web_search failed:', err);
        return {
          name: 'web_search',
          result: 'I had trouble reaching the internet just now. Please try again in a moment.'
        };
      }
    }

    default:
      console.warn('[ToolHandler] Unknown tool requested:', call.name);
      return {
        name: call.name,
        result: `Tool '${call.name}' is not implemented on the server.`
      };
  }
}
