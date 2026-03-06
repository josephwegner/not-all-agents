import { describe, it, expect, vi } from "vitest";
import {
  createInitialState,
  addPublicMessage,
  getActivePlayers,
  getCurrentPlayer,
  advanceTurn,
} from "../../src/game/state.js";
import { castVote, executeElimination } from "../../src/game/voting.js";
import type { Player } from "../../src/types/game.js";

function makePlayers(aiCount: number): Player[] {
  const players: Player[] = [
    { id: "human", displayName: "You", role: "human", personality: null, eliminated: false },
  ];
  for (let i = 0; i < aiCount; i++) {
    players.push({
      id: `ai${i}`,
      displayName: `AI${i}`,
      role: "ai",
      personality: `p${i}`,
      eliminated: false,
    });
  }
  return players;
}

describe("Game engine integration", () => {
  it("full game: AIs correctly eliminate human", () => {
    const players = makePlayers(3);
    const state = createInitialState(players, ["human", "ai0", "ai1", "ai2"]);

    // Simulate some turns
    addPublicMessage(state, "human", "Hello everyone!");
    advanceTurn(state);
    addPublicMessage(state, "ai0", "Hey there!");
    advanceTurn(state);

    // AI calls vote
    state.phase = "voting";
    castVote(state, "human", "ai0");
    castVote(state, "ai0", "human");
    castVote(state, "ai1", "human");
    castVote(state, "ai2", "human");

    const result = executeElimination(state);
    expect(result.eliminatedId).toBe("human");
    expect(result.gameOver).toBe(true);
    expect(state.winner).toBe("ai");
  });

  it("full game: human survives to win", () => {
    const players = makePlayers(2);
    const state = createInitialState(players, ["human", "ai0", "ai1"]);

    // Round 1: eliminate ai0
    state.phase = "voting";
    castVote(state, "human", "ai0");
    castVote(state, "ai0", "human");
    castVote(state, "ai1", "ai0");

    const r1 = executeElimination(state);
    expect(r1.eliminatedId).toBe("ai0");
    expect(r1.gameOver).toBe(true);
    expect(state.winner).toBe("human"); // only 1 AI left
  });

  it("variable agent count: 2 agents", () => {
    const players = makePlayers(2);
    const state = createInitialState(players, ["human", "ai0", "ai1"]);
    expect(getActivePlayers(state)).toHaveLength(3);
  });

  it("variable agent count: 5 agents", () => {
    const players = makePlayers(5);
    const ids = players.map((p) => p.id);
    const state = createInitialState(players, ids);
    expect(getActivePlayers(state)).toHaveLength(6);
  });

  it("variable agent count: 7 agents", () => {
    const players = makePlayers(7);
    const ids = players.map((p) => p.id);
    const state = createInitialState(players, ids);
    expect(getActivePlayers(state)).toHaveLength(8);
  });

  it("turn order skips eliminated and wraps correctly", () => {
    const players = makePlayers(3);
    const state = createInitialState(players, ["human", "ai0", "ai1", "ai2"]);

    // eliminate ai0
    players[1].eliminated = true;

    advanceTurn(state); // skip ai0 → ai1
    expect(getCurrentPlayer(state)?.id).toBe("ai1");

    advanceTurn(state); // ai2
    expect(getCurrentPlayer(state)?.id).toBe("ai2");

    advanceTurn(state); // wrap → human (round 2)
    expect(getCurrentPlayer(state)?.id).toBe("human");
    expect(state.round).toBe(2);
  });
});
