import type { TurnAction } from "../types/actions.js";
import type { GameState, Player } from "../types/game.js";
import { getActivePlayers } from "../game/state.js";
import {
  promptActionChoice,
  promptMessage,
  promptPlayerTarget,
} from "../ui/input.js";

export class HumanPlayer {
  readonly player: Player;

  constructor(player: Player) {
    this.player = player;
  }

  async takeTurn(state: GameState): Promise<TurnAction> {
    const choice = await promptActionChoice();

    if (choice === "group") {
      const message = await promptMessage("Your message:");
      return { type: "send_group_message", message };
    }

    if (choice === "private") {
      const targets = getActivePlayers(state).filter(
        (p) => p.id !== this.player.id
      );
      const targetId = await promptPlayerTarget(targets, "Send PM to:");
      const message = await promptMessage("Your private message:");
      return { type: "send_private_message", to: targetId, message };
    }

    return { type: "call_vote" };
  }

  async vote(state: GameState): Promise<string> {
    const targets = getActivePlayers(state).filter(
      (p) => p.id !== this.player.id
    );
    const targetId = await promptPlayerTarget(
      targets,
      "Vote to eliminate:"
    );
    return targetId;
  }
}
