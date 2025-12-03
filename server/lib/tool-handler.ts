// Tool handler for routing OpenAI function calls to appropriate handlers
import { searchWeb } from './web-search';

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ToolResult {
  name: string;
  result: string;
}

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
        const result = await searchWeb(query);
        console.log('[ToolHandler] web_search completed, result length:', result.length);
        return {
          name: 'web_search',
          result: result || 'No results found for this search query.'
        };
      } catch (error: any) {
        console.error('[ToolHandler] web_search failed:', error);
        return {
          name: 'web_search',
          result: `I couldn't complete the web search right now. Error: ${error.message || 'Unknown error'}`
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
