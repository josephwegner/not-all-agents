import { promptAgentCount } from "../src/ui/input.js";
import { OpenAIAdapter } from "../src/adapters/openai.js";
import { GameEngine } from "../src/game/engine.js";

process.on("SIGINT", () => {
  console.log("\nGoodbye!");
  process.exit(0);
});

async function main() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Error: OPENAI_API_KEY environment variable is required.");
    process.exit(1);
  }

  const agentCount = await promptAgentCount();
  const adapter = new OpenAIAdapter(apiKey);
  const engine = new GameEngine(adapter);
  await engine.start(agentCount);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
