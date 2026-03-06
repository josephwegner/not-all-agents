import { describe, it, expect, vi } from "vitest";
import { AIPlayer } from "../../src/players/ai-player.js";
import { createInitialState } from "../../src/game/state.js";
import type { ModelAdapter, CompletionResponse } from "../../src/types/adapter.js";
import type { Player } from "../../src/types/game.js";
import type { Personality } from "../../src/players/personalities.js";

function makePlayers(): Player[] {
  return [
    { id: "human", displayName: "You", role: "human", personality: null, eliminated: false },
    { id: "ai1", displayName: "Nova", role: "ai", personality: "Nova", eliminated: false },
    { id: "ai2", displayName: "Sable", role: "ai", personality: "Sable", eliminated: false },
  ];
}

const novaPersonality: Personality = {
  name: "Nova",
  description: "Analytical and direct",
  traits: "You ask pointed questions.",
};

function mockAdapter(response: Partial<CompletionResponse>): ModelAdapter {
  return {
    modelId: "mock",
    complete: vi.fn().mockResolvedValue({
      content: null,
      toolCalls: [],
      usage: { promptTokens: 0, completionTokens: 0 },
      ...response,
    }),
  };
}

describe("AIPlayer.takeTurn", () => {
  it("returns send_group_message action", async () => {
    const adapter = mockAdapter({
      toolCalls: [{ name: "send_group_message", arguments: { message: "Hello everyone!" } }],
    });
    const players = makePlayers();
    const state = createInitialState(players, ["human", "ai1", "ai2"]);
    const aiPlayer = new AIPlayer(players[1], novaPersonality, adapter);

    const action = await aiPlayer.takeTurn(state);
    expect(action).toEqual({ type: "send_group_message", message: "Hello everyone!" });
  });

  it("returns send_private_message action with resolved player id", async () => {
    const adapter = mockAdapter({
      toolCalls: [
        { name: "send_private_message", arguments: { to: "Sable", message: "Are you human?" } },
      ],
    });
    const players = makePlayers();
    const state = createInitialState(players, ["human", "ai1", "ai2"]);
    const aiPlayer = new AIPlayer(players[1], novaPersonality, adapter);

    const action = await aiPlayer.takeTurn(state);
    expect(action).toEqual({
      type: "send_private_message",
      to: "ai2",
      message: "Are you human?",
    });
  });

  it("returns call_vote action", async () => {
    const adapter = mockAdapter({
      toolCalls: [{ name: "call_vote", arguments: {} }],
    });
    const players = makePlayers();
    const state = createInitialState(players, ["human", "ai1", "ai2"]);
    const aiPlayer = new AIPlayer(players[1], novaPersonality, adapter);

    const action = await aiPlayer.takeTurn(state);
    expect(action).toEqual({ type: "call_vote" });
  });
});

describe("AIPlayer.vote", () => {
  it("returns target player id from cast_vote tool call", async () => {
    const adapter = mockAdapter({
      toolCalls: [{ name: "cast_vote", arguments: { target: "You" } }],
    });
    const players = makePlayers();
    const state = createInitialState(players, ["human", "ai1", "ai2"]);
    const aiPlayer = new AIPlayer(players[1], novaPersonality, adapter);

    const targetId = await aiPlayer.vote(state);
    expect(targetId).toBe("human");
  });
});

describe("AIPlayer.replyToPrivateMessage", () => {
  it("returns reply text", async () => {
    const adapter = mockAdapter({
      toolCalls: [{ name: "send_group_message", arguments: { message: "Interesting question..." } }],
    });
    const players = makePlayers();
    const state = createInitialState(players, ["human", "ai1", "ai2"]);
    const aiPlayer = new AIPlayer(players[1], novaPersonality, adapter);

    const reply = await aiPlayer.replyToPrivateMessage(state, players[0], "Hey, what do you think about Sable?");
    expect(reply).toBe("Interesting question...");
  });
});
