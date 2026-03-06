import type { ModelAdapter } from "../types/adapter.js";
import type { TurnAction } from "../types/actions.js";
import { turnActionTools, castVoteTool } from "../types/actions.js";
import type { GameState, Player, GameMessage } from "../types/game.js";
import type { Personality } from "./personalities.js";
import { buildSystemPrompt, buildVotePrompt } from "../prompts/system.js";
import { getVisibleMessages, getPlayerByName } from "../game/state.js";

function formatMessages(messages: GameMessage[], players: Player[]): string {
  const getDisplayName = (id: string) =>
    players.find((p) => p.id === id)?.displayName ?? id;

  return messages
    .map((msg) => {
      if (msg.type === "public") {
        return `[${getDisplayName(msg.from)}]: ${msg.message}`;
      }
      if (msg.type === "private") {
        return `[PM ${getDisplayName(msg.from)} -> ${getDisplayName(msg.to)}]: ${msg.message}`;
      }
      if (msg.type === "narration") {
        return `(${getDisplayName(msg.from)} sent a private message to ${getDisplayName(msg.to)})`;
      }
      return "";
    })
    .join("\n");
}

export class AIPlayer {
  readonly player: Player;
  readonly personality: Personality;
  private adapter: ModelAdapter;

  constructor(player: Player, personality: Personality, adapter: ModelAdapter) {
    this.player = player;
    this.personality = personality;
    this.adapter = adapter;
  }

  async takeTurn(state: GameState): Promise<TurnAction> {
    const visible = getVisibleMessages(state, this.player.id);
    const systemPrompt = buildSystemPrompt(
      this.personality,
      state.players,
      this.player.id
    );

    const historyText = formatMessages(visible, state.players);
    const userContent = historyText
      ? `Here is the conversation so far:\n\n${historyText}\n\nIt's your turn. Choose an action.`
      : "The game has just started. It's your turn. Choose an action.";

    const response = await this.adapter.complete({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      maxTokens: 1024,
      enableThinking: true,
      tools: turnActionTools,
    });

    return this.parseToolCall(response.toolCalls[0], state);
  }

  async vote(state: GameState): Promise<string> {
    const visible = getVisibleMessages(state, this.player.id);
    const votePrompt = buildVotePrompt(
      this.personality,
      state.players,
      this.player.id
    );

    const historyText = formatMessages(visible, state.players);
    const userContent = historyText
      ? `Conversation history:\n\n${historyText}\n\nCast your vote now.`
      : "Cast your vote now.";

    const response = await this.adapter.complete({
      messages: [
        { role: "system", content: votePrompt },
        { role: "user", content: userContent },
      ],
      maxTokens: 256,
      enableThinking: true,
      tools: [castVoteTool],
    });

    const targetName = response.toolCalls[0]?.arguments?.target as string;
    const target = getPlayerByName(state, targetName);
    return target?.id ?? "";
  }

  async replyToPrivateMessage(
    state: GameState,
    fromPlayer: Player,
    message: string
  ): Promise<string> {
    const visible = getVisibleMessages(state, this.player.id);
    const systemPrompt = buildSystemPrompt(
      this.personality,
      state.players,
      this.player.id
    );

    const historyText = formatMessages(visible, state.players);
    const userContent = `${historyText ? `Conversation so far:\n\n${historyText}\n\n` : ""}${fromPlayer.displayName} just sent you a private message: "${message}"\n\nReply to them with a group message tool (your reply will be delivered privately).`;

    const response = await this.adapter.complete({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      maxTokens: 512,
      enableThinking: true,
      tools: [turnActionTools[0]], // send_group_message as reply vessel
    });

    const reply = response.toolCalls[0]?.arguments?.message as string;
    return reply ?? "";
  }

  private parseToolCall(
    toolCall: { name: string; arguments: Record<string, unknown> },
    state: GameState
  ): TurnAction {
    switch (toolCall.name) {
      case "send_group_message":
        return {
          type: "send_group_message",
          message: toolCall.arguments.message as string,
        };
      case "send_private_message": {
        const targetName = toolCall.arguments.to as string;
        const target = getPlayerByName(state, targetName);
        return {
          type: "send_private_message",
          to: target?.id ?? targetName,
          message: toolCall.arguments.message as string,
        };
      }
      case "call_vote":
        return { type: "call_vote" };
      default:
        return {
          type: "send_group_message",
          message: "(confused silence)",
        };
    }
  }
}
