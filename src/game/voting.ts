import type { GameState } from "../types/game.js";
import { eliminatePlayer, getActivePlayers } from "./state.js";

export function castVote(
  state: GameState,
  voterId: string,
  targetId: string
): void {
  state.votes.set(voterId, targetId);
}

export function tallyVotes(state: GameState): string | null {
  const counts = new Map<string, number>();
  for (const targetId of state.votes.values()) {
    counts.set(targetId, (counts.get(targetId) || 0) + 1);
  }

  let maxVotes = 0;
  let topTargets: string[] = [];
  for (const [targetId, count] of counts) {
    if (count > maxVotes) {
      maxVotes = count;
      topTargets = [targetId];
    } else if (count === maxVotes) {
      topTargets.push(targetId);
    }
  }

  if (topTargets.length === 1) return topTargets[0];
  return null; // tie — no elimination
}

export function executeElimination(state: GameState): {
  eliminatedId: string | null;
  gameOver: boolean;
} {
  const targetId = tallyVotes(state);
  state.votes.clear();

  if (!targetId) {
    state.phase = "playing";
    return { eliminatedId: null, gameOver: false };
  }

  eliminatePlayer(state, targetId);
  const target = state.players.find((p) => p.id === targetId);

  if (target?.role === "human") {
    state.phase = "ended";
    state.winner = "ai";
    return { eliminatedId: targetId, gameOver: true };
  }

  const active = getActivePlayers(state);
  const activeAIs = active.filter((p) => p.role === "ai");
  if (activeAIs.length <= 1) {
    state.phase = "ended";
    state.winner = "human";
    return { eliminatedId: targetId, gameOver: true };
  }

  state.phase = "playing";
  return { eliminatedId: targetId, gameOver: false };
}

export function allActivePlayersVoted(state: GameState): boolean {
  const active = getActivePlayers(state);
  return active.every((p) => state.votes.has(p.id));
}
