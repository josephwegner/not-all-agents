export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface CompletionRequest {
  messages: ChatMessage[];
  maxTokens: number;
  enableThinking: boolean;
  tools?: ToolDefinition[];
}

export interface CompletionResponse {
  content: string | null;
  toolCalls: ToolCall[];
  usage: {
    promptTokens: number;
    completionTokens: number;
    thinkingTokens?: number;
  };
}

export interface ModelAdapter {
  readonly modelId: string;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
}
