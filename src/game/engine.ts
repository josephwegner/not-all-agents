import type { ModelAdapter } from "../types/adapter.js";
import type { GameState, Player } from "../types/game.js";
import type { TurnAction } from "../types/actions.js";
import { AIPlayer } from "../players/ai-player.js";
import { HumanPlayer } from "../players/human-player.js";
import type { Personality } from "../players/personalities.js";
import { selectPersonalities } from "../players/personalities.js";
import {
  createInitialState,
  addPublicMessage,
  addPrivateMessage,
  getActivePlayers,
  getPlayerById,
  getCurrentPlayer,
  advanceTurn,
} from "./state.js";
import { castVote, executeElimination } from "./voting.js";
import {
  assignColors,
  renderMessage,
  renderTurnIndicator,
  renderVoteStart,
  renderVote,
  renderElimination,
  renderTie,
  renderGameOver,
  renderGameRecap,
  renderRoundHeader,
  renderPlayerList,
} from "../ui/renderer.js";

const humanNamePool = [
  "Ash", "Blake", "Cade", "Dane", "Eve",
  "Finn", "Gray", "Haze", "Iris", "Jules",
  "Kai", "Lane", "Max", "Nox", "Orion",
  "Pike", "Quinn", "Reed", "Sol", "Tess",
];

export class GameEngine {
  private state!: GameState;
  private adapter: ModelAdapter;
  private aiPlayers = new Map<string, AIPlayer>();
  private humanPlayer!: HumanPlayer;
  private humanDisplayName = "";
  private totalPromptTokens = 0;
  private totalCompletionTokens = 0;
  private totalThinkingTokens = 0;

  constructor(adapter: ModelAdapter) {
    this.adapter = this.wrapWithTracking(adapter);
  }

  private wrapWithTracking(adapter: ModelAdapter): ModelAdapter {
    const engine = this;
    return {
      get modelId() { return adapter.modelId; },
      async complete(request) {
        const response = await adapter.complete(request);
        engine.totalPromptTokens += response.usage.promptTokens;
        engine.totalCompletionTokens += response.usage.completionTokens;
        engine.totalThinkingTokens += response.usage.thinkingTokens ?? 0;
        return response;
      },
    };
  }

  async start(agentCount: number): Promise<void> {
    const personalities = selectPersonalities(agentCount);
    const players = this.createPlayers(personalities);
    const turnOrder = this.shuffle(players.map((p) => p.id));

    this.state = createInitialState(players, turnOrder);
    assignColors(players);

    for (const p of players) {
      if (p.role === "ai") {
        const personality = personalities.find(
          (pers) => pers.name === p.displayName
        )!;
        this.aiPlayers.set(p.id, new AIPlayer(p, personality, this.adapter));
      } else {
        this.humanPlayer = new HumanPlayer(p);
      }
    }

    console.log("\nWelcome to Not All Agents!");
    console.log(`You are playing as ${this.humanDisplayName}. Blend in!\n`);
    renderPlayerList(this.state.players);

    await this.gameLoop();
  }

  private createPlayers(personalities: Personality[]): Player[] {
    const aiNames = new Set(personalities.map((p) => p.name));
    const available = humanNamePool.filter((n) => !aiNames.has(n));
    const humanName = available[Math.floor(Math.random() * available.length)];
    this.humanDisplayName = humanName;

    const players: Player[] = [
      {
        id: "human",
        displayName: humanName,
        role: "human",
        personality: null,
        eliminated: false,
      },
    ];

    for (const p of personalities) {
      players.push({
        id: `ai-${p.name.toLowerCase()}`,
        displayName: p.name,
        role: "ai",
        personality: p.name,
        eliminated: false,
      });
    }

    return players;
  }

  private shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private async gameLoop(): Promise<void> {
    let lastRound = 0;

    while (true) {
      if (this.state.phase !== "playing") break;

      if (this.state.round !== lastRound) {
        renderRoundHeader(this.state.round);
        lastRound = this.state.round;
      }

      const current = getCurrentPlayer(this.state)!;

      if (current.eliminated) {
        advanceTurn(this.state);
        continue;
      }

      let action: TurnAction;

      if (current.role === "human") {
        renderTurnIndicator();
        action = await this.humanPlayer.takeTurn(this.state);
      } else {
        const ai = this.aiPlayers.get(current.id)!;
        action = await ai.takeTurn(this.state);
      }

      await this.executeAction(current, action);

      if ((this.state.phase as string) === "voting") {
        await this.runVoting(current);
        if ((this.state.phase as string) === "ended") break;
      }

      if (this.state.phase === "playing") {
        console.log();
        advanceTurn(this.state);
      }
    }

    renderGameOver(this.state);
    renderGameRecap(this.state, {
      promptTokens: this.totalPromptTokens,
      completionTokens: this.totalCompletionTokens,
      thinkingTokens: this.totalThinkingTokens,
    });
  }

  private async executeAction(
    player: Player,
    action: TurnAction
  ): Promise<void> {
    switch (action.type) {
      case "send_group_message": {
        addPublicMessage(this.state, player.id, action.message);
        const msg = this.state.messages[this.state.messages.length - 1];
        renderMessage(msg, this.state.players);
        break;
      }
      case "send_private_message": {
        addPrivateMessage(this.state, player.id, action.to, action.message);
        const pm = this.state.messages[this.state.messages.length - 2]; // PM
        const narration = this.state.messages[this.state.messages.length - 1]; // narration
        // Show PM to human if they're a participant
        if (player.id === "human" || action.to === "human") {
          renderMessage(pm, this.state.players);
        } else {
          renderMessage(narration, this.state.players);
        }

        // Get reply from recipient
        const recipient = getPlayerById(this.state, action.to);
        if (recipient && !recipient.eliminated) {
          let reply: string;
          if (recipient.role === "ai") {
            const ai = this.aiPlayers.get(recipient.id)!;
            reply = await ai.replyToPrivateMessage(
              this.state,
              player,
              action.message
            );
          } else {
            const { promptMessage } = await import("../ui/input.js");
            reply = await promptMessage(
              `${player.displayName} PMed you. Reply:`
            );
          }

          if (reply) {
            addPrivateMessage(this.state, recipient.id, player.id, reply);
            const replyPm =
              this.state.messages[this.state.messages.length - 2];
            const replyNarration =
              this.state.messages[this.state.messages.length - 1];
            if (recipient.id === "human" || player.id === "human") {
              renderMessage(replyPm, this.state.players);
            } else {
              renderMessage(replyNarration, this.state.players);
            }
          }
        }
        break;
      }
      case "call_vote": {
        renderVoteStart(player.displayName);
        this.state.phase = "voting";
        break;
      }
    }
  }

  private async runVoting(caller: Player): Promise<void> {
    const active = getActivePlayers(this.state);

    for (const player of active) {
      let targetId: string;

      if (player.role === "human") {
        targetId = await this.humanPlayer.vote(this.state);
      } else {
        const ai = this.aiPlayers.get(player.id)!;
        targetId = await ai.vote(this.state);
      }

      castVote(this.state, player.id, targetId);
      const target = getPlayerById(this.state, targetId);
      renderVote(player.displayName, target?.displayName ?? targetId);
    }

    const voteSummary = active
      .map((p) => {
        const targetId = this.state.votes.get(p.id);
        const target = targetId ? getPlayerById(this.state, targetId) : null;
        return `${p.displayName} voted for ${target?.displayName ?? "unknown"}`;
      })
      .join(", ");

    const result = executeElimination(this.state);

    if (result.eliminatedId) {
      const eliminated = getPlayerById(this.state, result.eliminatedId);
      const name = eliminated?.displayName ?? result.eliminatedId;
      renderElimination(name);
      addPublicMessage(
        this.state,
        "system",
        `Vote results: ${voteSummary}. ${name} has been eliminated.`
      );
    } else {
      renderTie();
      addPublicMessage(
        this.state,
        "system",
        `Vote results: ${voteSummary}. The vote was a tie — no one was eliminated.`
      );
    }
  }
}
