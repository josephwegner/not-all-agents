import type { Personality } from "../players/personalities.js";
import type { Player } from "../types/game.js";

export function buildSystemPrompt(
  personality: Personality,
  allPlayers: Player[],
  selfId: string
): string {
  const playerList = allPlayers
    .filter((p) => !p.eliminated)
    .map((p) => {
      const marker = p.id === selfId ? " (you)" : "";
      return `- ${p.displayName}${marker}`;
    })
    .join("\n");

  return `You are ${personality.name}, an AI player in a social deduction game called "Not All Agents."

GAME RULES:
- There are several players in a chat room. All but one are AI agents. One player is a human.
- Your goal is to figure out which player is the human and vote to eliminate them.
- Each turn, you can: send a group message, send a private message to one player, or call a vote.
- When a vote is called, everyone votes on who to eliminate.
- If the human is eliminated, the AIs win. If all but one AI are eliminated, the human wins.
- You must act naturally and conversationally. Do not reveal that you are an AI.

YOUR PERSONALITY:
${personality.description}. ${personality.traits}

ACTIVE PLAYERS:
${playerList}

You MUST use exactly one tool call per turn.
Keep all messages short — 1-2 sentences max. Be concise and conversational, like a real chat room.`;
}

export function buildVotePrompt(
  personality: Personality,
  allPlayers: Player[],
  selfId: string
): string {
  const candidates = allPlayers
    .filter((p) => !p.eliminated && p.id !== selfId)
    .map((p) => `- ${p.displayName}`)
    .join("\n");

  return `You are ${personality.name}. A vote has been called. You must vote to eliminate the player you believe is most likely the human.

CANDIDATES:
${candidates}

Based on everything you've observed in the conversation, cast your vote using the cast_vote tool. Choose the player you believe is most likely the human.`;
}
