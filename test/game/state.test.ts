import { describe, it, expect } from "vitest";
import {
  createInitialState,
  addPublicMessage,
  addPrivateMessage,
  eliminatePlayer,
  getVisibleMessages,
  getActivePlayers,
  getPlayerByName,
  advanceTurn,
  getCurrentPlayer,
} from "../../src/game/state.js";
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

describe("createInitialState", () => {
  it("creates state with correct defaults", () => {
    const players = makePlayers(3);
    const order = ["p0", "p1", "p2"];
    const state = createInitialState(players, order);

    expect(state.players).toHaveLength(3);
    expect(state.turnOrder).toEqual(order);
    expect(state.messages).toEqual([]);
    expect(state.votes.size).toBe(0);
    expect(state.phase).toBe("playing");
    expect(state.round).toBe(1);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.winner).toBeNull();
  });
});

describe("addPublicMessage", () => {
  it("appends a public message", () => {
    const state = createInitialState(makePlayers(2), ["p0", "p1"]);
    addPublicMessage(state, "p0", "Hello everyone!");
    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]).toEqual({
      type: "public",
      from: "p0",
      message: "Hello everyone!",
    });
  });
});

describe("addPrivateMessage", () => {
  it("appends both a PM and a narration", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    addPrivateMessage(state, "p0", "p1", "Secret stuff");
    expect(state.messages).toHaveLength(2);
    expect(state.messages[0]).toEqual({
      type: "private",
      from: "p0",
      to: "p1",
      message: "Secret stuff",
    });
    expect(state.messages[1]).toEqual({
      type: "narration",
      from: "p0",
      to: "p1",
    });
  });
});

describe("eliminatePlayer", () => {
  it("marks a player as eliminated", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    eliminatePlayer(state, "p1");
    expect(state.players.find((p) => p.id === "p1")!.eliminated).toBe(true);
  });
});

describe("getVisibleMessages", () => {
  it("shows public and narration to everyone", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    addPublicMessage(state, "p0", "Hi all");
    addPrivateMessage(state, "p0", "p1", "Secret");

    const p2View = getVisibleMessages(state, "p2");
    expect(p2View).toHaveLength(2); // public + narration
    expect(p2View[0].type).toBe("public");
    expect(p2View[1].type).toBe("narration");
  });

  it("shows PM content only to participants", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    addPrivateMessage(state, "p0", "p1", "Secret");

    const p0View = getVisibleMessages(state, "p0");
    const p1View = getVisibleMessages(state, "p1");
    expect(p0View).toHaveLength(2); // PM + narration
    expect(p1View).toHaveLength(2);
    expect(p0View[0].type).toBe("private");
    expect(p1View[0].type).toBe("private");
  });
});

describe("getActivePlayers", () => {
  it("excludes eliminated players", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    eliminatePlayer(state, "p1");
    expect(getActivePlayers(state)).toHaveLength(2);
  });
});

describe("getPlayerByName", () => {
  it("finds player by display name", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    expect(getPlayerByName(state, "Player1")?.id).toBe("p1");
  });

  it("returns undefined for unknown name", () => {
    const state = createInitialState(makePlayers(2), ["p0", "p1"]);
    expect(getPlayerByName(state, "Nobody")).toBeUndefined();
  });
});

describe("advanceTurn", () => {
  it("moves to the next player", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    advanceTurn(state);
    expect(getCurrentPlayer(state)?.id).toBe("p1");
  });

  it("skips eliminated players", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    eliminatePlayer(state, "p1");
    advanceTurn(state);
    expect(getCurrentPlayer(state)?.id).toBe("p2");
  });

  it("wraps around and increments round", () => {
    const state = createInitialState(makePlayers(3), ["p0", "p1", "p2"]);
    advanceTurn(state); // p1
    advanceTurn(state); // p2
    advanceTurn(state); // p0 (round 2)
    expect(getCurrentPlayer(state)?.id).toBe("p0");
    expect(state.round).toBe(2);
  });
});
