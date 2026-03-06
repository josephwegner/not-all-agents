import * as readline from "node:readline";
import { select } from "@inquirer/prompts";
import type { Player } from "../types/game.js";

export async function promptActionChoice(): Promise<
  "group" | "private" | "vote"
> {
  const action = await select({
    message: "What would you like to do?",
    choices: [
      { name: "Send a group message", value: "group" as const },
      { name: "Send a private message", value: "private" as const },
      { name: "Call a vote", value: "vote" as const },
    ],
  });
  return action;
}

export async function promptMessage(prompt: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(`${prompt} `, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

export async function promptPlayerTarget(
  players: Player[],
  prompt: string
): Promise<string> {
  const target = await select({
    message: prompt,
    choices: players.map((p) => ({
      name: p.displayName,
      value: p.id,
    })),
  });
  return target;
}

export async function promptAgentCount(): Promise<number> {
  const count = await select({
    message: "How many AI agents? (2-7)",
    choices: [2, 3, 4, 5, 6, 7].map((n) => ({
      name: `${n} agents`,
      value: n,
    })),
    default: 5,
  });
  return count;
}
