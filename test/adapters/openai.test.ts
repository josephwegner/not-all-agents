import { describe, it, expect, vi, beforeEach } from "vitest";
import { OpenAIAdapter } from "../../src/adapters/openai.js";

const mockCreate = vi.fn();

vi.mock("openai", () => {
  return {
    default: class {
      chat = { completions: { create: mockCreate } };
    },
  };
});

describe("OpenAIAdapter", () => {
  let adapter: OpenAIAdapter;

  beforeEach(() => {
    adapter = new OpenAIAdapter("fake-key", "gpt-4.1-mini");
  });

  it("returns content from a simple completion", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: "Hello!", tool_calls: undefined } }],
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    });

    const res = await adapter.complete({
      messages: [{ role: "user", content: "Hi" }],
      maxTokens: 100,
      enableThinking: false,
    });

    expect(res.content).toBe("Hello!");
    expect(res.toolCalls).toEqual([]);
    expect(res.usage.promptTokens).toBe(10);
  });

  it("parses tool calls from response", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              {
                id: "tc1",
                type: "function",
                function: {
                  name: "send_group_message",
                  arguments: '{"message":"Hello everyone!"}',
                },
              },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 20, completion_tokens: 10 },
    });

    const res = await adapter.complete({
      messages: [{ role: "user", content: "Your turn" }],
      maxTokens: 200,
      enableThinking: true,
      tools: [
        {
          name: "send_group_message",
          description: "Send group message",
          parameters: {
            type: "object",
            properties: { message: { type: "string" } },
          },
        },
      ],
    });

    expect(res.content).toBeNull();
    expect(res.toolCalls).toHaveLength(1);
    expect(res.toolCalls[0].name).toBe("send_group_message");
    expect(res.toolCalls[0].arguments).toEqual({
      message: "Hello everyone!",
    });
  });

  it("passes tools to the API in correct format", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: "ok", tool_calls: undefined } }],
      usage: { prompt_tokens: 5, completion_tokens: 2 },
    });

    await adapter.complete({
      messages: [{ role: "system", content: "test" }],
      maxTokens: 100,
      enableThinking: false,
      tools: [
        {
          name: "my_tool",
          description: "A tool",
          parameters: { type: "object", properties: {} },
        },
      ],
    });

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        tools: [
          {
            type: "function",
            function: {
              name: "my_tool",
              description: "A tool",
              parameters: { type: "object", properties: {} },
            },
          },
        ],
      })
    );
  });
});
