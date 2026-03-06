import chalk from "chalk";
import type { Player, GameMessage, GameState } from "../types/game.js";

const playerColors = [
  chalk.blue,
  chalk.green,
  chalk.magenta,
  chalk.yellow,
  chalk.red,
  chalk.cyan,
  chalk.white,
  chalk.blueBright,
];

const colorMap = new Map<string, (text: string) => string>();

export function assignColors(players: Player[]): void {
  colorMap.clear();
  players.forEach((p, i) => {
    colorMap.set(p.id, playerColors[i % playerColors.length]);
  });
}

function colorName(playerId: string, name: string): string {
  const colorFn = colorMap.get(playerId);
  return colorFn ? colorFn(name) : name;
}

export function renderMessage(msg: GameMessage, players: Player[]): void {
  const getName = (id: string) =>
    players.find((p) => p.id === id)?.displayName ?? id;

  if (msg.type === "public") {
    const name = colorName(msg.from, getName(msg.from));
    console.log(`${name}: ${msg.message}`);
  } else if (msg.type === "private") {
    const from = colorName(msg.from, getName(msg.from));
    const to = colorName(msg.to, getName(msg.to));
    console.log(chalk.cyan(`[PM ${from} ${chalk.cyan("->")} ${to}]: ${msg.message}`));
  } else if (msg.type === "narration") {
    const from = getName(msg.from);
    const to = getName(msg.to);
    console.log(chalk.dim(`(${from} sent a private message to ${to})`));
  }
}

export function renderTurnIndicator(): void {
  console.log(chalk.bold.whiteBright("\n>>> It's your turn <<<\n"));
}

export function renderVoteStart(callerName: string): void {
  console.log(chalk.yellow(`\n--- ${callerName} has called a vote! ---\n`));
}

export function renderVote(voterName: string, targetName: string): void {
  console.log(chalk.yellow(`${voterName} votes to eliminate ${targetName}`));
}

export function renderElimination(playerName: string): void {
  console.log(chalk.red.bold(`\n${playerName} has been eliminated!\n`));
}

export function renderTie(): void {
  console.log(chalk.yellow("\nThe vote was a tie! No one is eliminated.\n"));
}

export function renderGameOver(state: GameState): void {
  if (state.winner === "ai") {
    console.log(
      chalk.red.bold(
        "\n========================================\n  The AIs have identified the human!\n  AIs WIN!\n========================================\n"
      )
    );
  } else {
    console.log(
      chalk.green.bold(
        "\n========================================\n  The human has survived!\n  HUMAN WINS!\n========================================\n"
      )
    );
  }
}

export function renderGameRecap(
  state: GameState,
  tokenUsage: { promptTokens: number; completionTokens: number; thinkingTokens: number }
): void {
  console.log(chalk.bold("\n=== GAME RECAP ===\n"));
  console.log(chalk.dim("Full conversation log (including all private messages):\n"));

  const getName = (id: string) =>
    state.players.find((p) => p.id === id)?.displayName ?? id;

  const msgs = state.messages.filter((m) => m.type !== "narration");
  for (let i = 0; i < msgs.length; i++) {
    const msg = msgs[i];
    const prev = msgs[i - 1];

    if (prev) {
      const samePmThread =
        msg.type === "private" &&
        prev.type === "private" &&
        new Set([msg.from, msg.to, prev.from, prev.to]).size === 2;
      if (!samePmThread) console.log();
    }

    if (msg.type === "public") {
      const name = colorName(msg.from, getName(msg.from));
      console.log(`${name}: ${msg.message}`);
    } else if (msg.type === "private") {
      const from = colorName(msg.from, getName(msg.from));
      const to = colorName(msg.to, getName(msg.to));
      console.log(chalk.cyan(`[PM ${from} ${chalk.cyan("->")} ${to}]: ${msg.message}`));
    }
  }

  const total = tokenUsage.promptTokens + tokenUsage.completionTokens;
  console.log(chalk.dim(`\n--- Token Usage ---`));
  console.log(chalk.dim(`Prompt: ${tokenUsage.promptTokens.toLocaleString()} | Completion: ${tokenUsage.completionTokens.toLocaleString()} (${tokenUsage.thinkingTokens.toLocaleString()} thinking) | Total: ${total.toLocaleString()}`));
  console.log();
}

export function renderRoundHeader(round: number): void {
  console.log(chalk.dim(`\n--- Round ${round} ---\n`));
}

export function renderPlayerList(players: Player[]): void {
  console.log(chalk.bold("\nPlayers:"));
  for (const p of players) {
    const status = p.eliminated ? chalk.red(" [ELIMINATED]") : "";
    const name = colorName(p.id, p.displayName);
    console.log(`  ${name}${status}`);
  }
  console.log();
}
