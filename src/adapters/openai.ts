import OpenAI from "openai";
import type {
  ModelAdapter,
  CompletionRequest,
  CompletionResponse,
  ToolCall,
} from "../types/adapter.js";

export class OpenAIAdapter implements ModelAdapter {
  readonly modelId: string;
  private client: OpenAI;

  constructor(apiKey: string, modelId: string = "o4-mini") {
    this.modelId = modelId;
    this.client = new OpenAI({ apiKey });
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const isReasoning = this.modelId.startsWith("o");

    const messages: OpenAI.ChatCompletionMessageParam[] = request.messages.map(
      (m) => ({
        role: isReasoning && m.role === "system" ? "developer" : m.role,
        content: m.content,
      } as OpenAI.ChatCompletionMessageParam)
    );

    const tools: OpenAI.ChatCompletionTool[] | undefined = request.tools?.map(
      (t) => ({
        type: "function" as const,
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      })
    );

    const reasoningEffort =
      isReasoning && request.enableThinking ? "medium" : undefined;

    const response = await this.client.chat.completions.create({
      model: this.modelId,
      messages,
      ...(isReasoning
        ? { max_completion_tokens: request.maxTokens + 2048 }
        : { max_tokens: request.maxTokens }),
      tools,
      tool_choice: tools ? "auto" : undefined,
      ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
    } as OpenAI.ChatCompletionCreateParamsNonStreaming);

    const choice = response.choices[0];
    const content = choice.message.content;

    const toolCalls: ToolCall[] = (choice.message.tool_calls ?? []).map(
      (tc) => ({
        name: tc.function.name,
        arguments: JSON.parse(tc.function.arguments),
      })
    );

    const usage = response.usage as Record<string, unknown> | undefined;
    const reasoningTokens =
      ((usage?.completion_tokens_details as Record<string, unknown>)
        ?.reasoning_tokens as number) ?? 0;

    return {
      content,
      toolCalls,
      usage: {
        promptTokens: (usage?.prompt_tokens as number) ?? 0,
        completionTokens: (usage?.completion_tokens as number) ?? 0,
        thinkingTokens: reasoningTokens || undefined,
      },
    };
  }
}
