import type {
  GameState,
  Player,
  GameMessage,
  PublicMessage,
  PrivateMessage,
  PrivateMessageNarration,
} from "../types/game.js";

export function createInitialState(
  players: Player[],
  turnOrder: string[]
): GameState {
  return {
    players,
    turnOrder,
    messages: [],
    votes: new Map(),
    phase: "playing",
    round: 1,
    currentTurnIndex: 0,
    winner: null,
  };
}

export function addPublicMessage(
  state: GameState,
  from: string,
  message: string
): void {
  const msg: PublicMessage = { type: "public", from, message };
  state.messages.push(msg);
}

export function addPrivateMessage(
  state: GameState,
  from: string,
  to: string,
  message: string
): void {
  const pm: PrivateMessage = { type: "private", from, to, message };
  const narration: PrivateMessageNarration = { type: "narration", from, to };
  state.messages.push(pm);
  state.messages.push(narration);
}

export function eliminatePlayer(state: GameState, playerId: string): void {
  const player = state.players.find((p) => p.id === playerId);
  if (player) {
    player.eliminated = true;
  }
}

export function getVisibleMessages(
  state: GameState,
  playerId: string
): GameMessage[] {
  return state.messages.filter((msg) => {
    if (msg.type === "public") return true;
    if (msg.type === "narration") return true;
    if (msg.type === "private") {
      return msg.from === playerId || msg.to === playerId;
    }
    return false;
  });
}

export function getActivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.eliminated);
}

export function getPlayerByName(
  state: GameState,
  name: string
): Player | undefined {
  return state.players.find((p) => p.displayName === name);
}

export function getPlayerById(
  state: GameState,
  id: string
): Player | undefined {
  return state.players.find((p) => p.id === id);
}

export function advanceTurn(state: GameState): void {
  const active = state.turnOrder.filter((id) => {
    const p = state.players.find((pl) => pl.id === id);
    return p && !p.eliminated;
  });

  if (active.length === 0) return;

  let nextIndex = state.currentTurnIndex + 1;
  while (true) {
    if (nextIndex >= state.turnOrder.length) {
      nextIndex = 0;
      state.round++;
    }
    const playerId = state.turnOrder[nextIndex];
    const player = state.players.find((p) => p.id === playerId);
    if (player && !player.eliminated) {
      state.currentTurnIndex = nextIndex;
      return;
    }
    nextIndex++;
  }
}

export function getCurrentPlayer(state: GameState): Player | undefined {
  const id = state.turnOrder[state.currentTurnIndex];
  return state.players.find((p) => p.id === id);
}
