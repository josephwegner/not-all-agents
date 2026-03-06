import { describe, it, expect } from "vitest";
import {
  castVote,
  tallyVotes,
  executeElimination,
  allActivePlayersVoted,
} from "../../src/game/voting.js";
import { createInitialState } from "../../src/game/state.js";
import type { Player } from "../../src/types/game.js";

function makePlayers(count: number): Player[] {
  const players: Player[] = [];
  for (let i = 0; i < count; i++) {
    players.push({
      id: `p${i}`,
      displayName: `Player${i}`,
      role: i === 0 ? "human" : "ai",
      personality: i === 0 ? null : `personality-${i}`,
      eliminated: false,
    });
  }
  return players;
}

describe("castVote", () => {
  it("records a vote", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    castVote(state, "p1", "p0");
    expect(state.votes.get("p1")).toBe("p0");
  });
});

describe("tallyVotes", () => {
  it("returns majority target", () => {
    const state = createInitialState(makePlayers(4), [
      "p0",
      "p1",
      "p2",
      "p3",
    ]);
    castVote(state, "p0", "p2");
    castVote(state, "p1", "p2");
    castVote(state, "p2", "p0");
    castVote(state, "p3", "p2");
    expect(tallyVotes(state)).toBe("p2");
  });

  it("returns null on tie", () => {
    const state = createInitialState(makePlayers(4), [
      "p0",
      "p1",
      "p2",
      "p3",
    ]);
    castVote(state, "p0", "p2");
    castVote(state, "p1", "p2");
    castVote(state, "p2", "p0");
    castVote(state, "p3", "p0");
    expect(tallyVotes(state)).toBeNull();
  });
});

describe("executeElimination", () => {
  it("eliminates human → AIs win", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    state.phase = "voting";
    castVote(state, "p1", "p0");
    castVote(state, "p2", "p0");
    castVote(state, "p0", "p1");

    const result = executeElimination(state);
    expect(result.eliminatedId).toBe("p0");
    expect(result.gameOver).toBe(true);
    expect(state.winner).toBe("ai");
    expect(state.phase).toBe("ended");
  });

  it("eliminates AI → game continues if >1 AI left", () => {
    const state = createInitialState(makePlayers(4), [
      "p0",
      "p1",
      "p2",
      "p3",
    ]);
    state.phase = "voting";
    castVote(state, "p0", "p1");
    castVote(state, "p2", "p1");
    castVote(state, "p3", "p1");
    castVote(state, "p1", "p0");

    const result = executeElimination(state);
    expect(result.eliminatedId).toBe("p1");
    expect(result.gameOver).toBe(false);
    expect(state.phase).toBe("playing");
  });

  it("eliminates AI → human wins if only 1 AI left", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    state.phase = "voting";
    // eliminate p1 first
    state.players.find((p) => p.id === "p1")!.eliminated = true;

    castVote(state, "p0", "p2");
    castVote(state, "p2", "p0");
    // Only active: p0, p2. p0 voted p2, p2 voted p0 → tie
    // Let's fix: need majority
    state.votes.clear();
    castVote(state, "p0", "p2");

    const result = executeElimination(state);
    expect(result.eliminatedId).toBe("p2");
    expect(result.gameOver).toBe(true);
    expect(state.winner).toBe("human");
  });

  it("tie → no elimination, back to playing", () => {
    const state = createInitialState(makePlayers(4), [
      "p0",
      "p1",
      "p2",
      "p3",
    ]);
    state.phase = "voting";
    castVote(state, "p0", "p1");
    castVote(state, "p1", "p0");
    castVote(state, "p2", "p1");
    castVote(state, "p3", "p0");

    const result = executeElimination(state);
    expect(result.eliminatedId).toBeNull();
    expect(result.gameOver).toBe(false);
    expect(state.phase).toBe("playing");
  });
});

describe("allActivePlayersVoted", () => {
  it("returns false when not all voted", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    castVote(state, "p0", "p1");
    expect(allActivePlayersVoted(state)).toBe(false);
  });

  it("returns true when all active have voted", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    castVote(state, "p0", "p1");
    castVote(state, "p1", "p0");
    castVote(state, "p2", "p0");
    expect(allActivePlayersVoted(state)).toBe(true);
  });

  it("ignores eliminated players", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    state.players.find((p) => p.id === "p1")!.eliminated = true;
    castVote(state, "p0", "p2");
    castVote(state, "p2", "p0");
    expect(allActivePlayersVoted(state)).toBe(true);
  });
});
