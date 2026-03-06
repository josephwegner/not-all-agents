# not-all-agents: AI Social Deduction Game

## Context

A CLI game where AI agents try to identify the 1 human player in a chat room. Round-robin turns with group messages, private messages, and vote-calling. AIs win by correctly voting out the human; human wins by surviving until only 1 AI remains. Built in TypeScript with a custom model adapter interface for future model swapping. OpenAI (GPT-5 mini) only for now.

## Project Structure

```
~/Code/Personal_Code/not-all-agents/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── bin/
│   └── play.ts                    # Entry point
├── src/
│   ├── types/
│   │   ├── game.ts                # Game state, player, message types
│   │   ├── adapter.ts             # Model adapter interface
│   │   └── actions.ts             # Turn action types (tool call schemas)
│   ├── adapters/
│   │   └── openai.ts              # GPT-5 mini adapter w/ function calling + thinking
│   ├── game/
│   │   ├── engine.ts              # Core game loop & state machine
│   │   ├── state.ts               # Game state management
│   │   └── voting.ts              # Vote collection & elimination
│   ├── players/
│   │   ├── ai-player.ts           # AI: prompt assembly, tool call handling
│   │   ├── human-player.ts        # Human: CLI input handling
│   │   └── personalities.ts       # AI personality definitions
│   ├── prompts/
│   │   └── system.ts              # System prompt (game rules + personality)
│   └── ui/
│       ├── renderer.ts            # CLI renderer (chalk)
│       └── input.ts               # inquirer-based input helpers
└── test/
    ├── adapters/
    │   └── openai.test.ts
    ├── game/
    │   ├── engine.test.ts
    │   ├── state.test.ts
    │   └── voting.test.ts
    └── players/
        ├── ai-player.test.ts
        └── personalities.test.ts
```

## Key Design Decisions

**Function/tool calling for AI actions** — AI players choose actions via OpenAI function calling (tools). Three tools are defined: `send_group_message`, `send_private_message`, `call_vote`. The model returns a structured tool call, no parsing needed. The adapter interface includes a `tools` field on the request and returns `toolCalls` on the response.

**Custom adapter interface** — Minimal: `complete(request) → response`. Strips thinking tokens internally. Future providers implement the same interface. Function calling schemas are passed through — each provider maps them to their native tool format.

**Per-player chat history views** — Each player sees: all public messages, all PM narrations ("A PMed B"), and full content of PMs they participated in.

**Thinking budget** — ~2000 tokens for reasoning per turn, walled off from game state/history.

**Configurable agent count** — CLI prompts for number of AI agents at game start (2-7, default 5). Personalities are drawn from a pool.

## Key Interfaces

### Model Adapter (`src/types/adapter.ts`)
```typescript
interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
}

interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

interface CompletionRequest {
  messages: ChatMessage[];
  maxTokens: number;
  enableThinking: boolean;
  tools?: ToolDefinition[];
}

interface CompletionResponse {
  content: string | null;
  toolCalls: ToolCall[];
  usage: { promptTokens: number; completionTokens: number; thinkingTokens?: number };
}

interface ModelAdapter {
  readonly modelId: string;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
}
```

### Turn Action Tools (`src/types/actions.ts`)
Three tool definitions the AI can call:
- `send_group_message({ message: string })` — broadcast to all
- `send_private_message({ to: string, message: string })` — PM a specific player
- `call_vote()` — begin elimination vote

### Game Types (`src/types/game.ts`)
- `Player` — id, display name, role (ai|human), personality, eliminated flag
- `PublicMessage`, `PrivateMessage`, `PrivateMessageNarration` — discriminated union as `GameMessage`
- `GameState` — players, turnOrder, messages, votes, phase (playing|voting|ended), round, winner

## AI Personalities (pool of 7)

1. **Nova** — Analytical, direct. Pointed questions, logical cases, catches inconsistencies.
2. **Sable** — Warm, social. Builds rapport, frequent PM user, reads emotional cues.
3. **Rook** — Strategic, quiet. Observes early, high-impact statements, leads late-game votes.
4. **Jett** — Chaotic, provocative. Bold accusations, humor/pressure, PM alliances.
5. **Echo** — Methodical, fair. Structured discussions, tracks participation, process-oriented.
6. **Flint** — Skeptical, contrarian. Challenges consensus, devil's advocate, trusts no one easily.
7. **Lyra** — Creative, intuitive. Asks unexpected questions, reads between the lines, follows hunches.

First N personalities are used based on agent count chosen at game start.

## Game Flow

1. **Init**: CLI prompts for number of agents (default 5). Create AI + human players, shuffle turn order.
2. **Round loop** (round-robin, skip eliminated):
   - Build visible history for current player
   - AI turn: system prompt + history → adapter call with tools → execute returned tool call
   - Human turn: CLI prompts for action + message
   - Execute action:
     - `send_group_message`: append PublicMessage, render
     - `send_private_message`: append PM + narration, get recipient reply
     - `call_vote`: enter voting phase
3. **Voting**: Each player votes (AI via `cast_vote` tool call, human via CLI)
   - Majority target eliminated
   - If target is human → AIs win
   - If target is AI → eliminate, check win condition, resume

## CLI UX

- chalk colors: each player gets a distinct color, PMs in cyan, narrations dim gray, votes yellow, eliminations red
- @inquirer/prompts: action selection, PM target, message input, vote target
- Game start: prompt for number of agents
- Turn indicator: `>>> It's your turn <<<`
- Game outcome: bold green/red banner

## Entry Point (`bin/play.ts`)

- Prompts for number of agents via inquirer
- Reads `OPENAI_API_KEY` from env
- Instantiates OpenAI adapter (GPT-5 mini hardcoded for now)
- Creates engine, starts game

## Dependencies

- `openai` — OpenAI SDK
- `chalk` — terminal colors
- `@inquirer/prompts` — interactive CLI input
- `tsx`, `typescript`, `@types/node`, `vitest` — dev tooling

## Implementation Order (TDD)

All development uses mocks — no live API key available during dev. Write tests first, then implement to pass them.

1. **Types + project setup** — `package.json`, `tsconfig.json`, `vitest.config.ts`, all type files
2. **Game state** — Tests for state transitions (add message, eliminate player, build visible history). Then implement `state.ts`.
3. **Voting** — Tests for vote tallying, elimination logic, win conditions. Then implement `voting.ts`.
4. **OpenAI adapter** — Tests with mocked OpenAI SDK (vi.mock) for tool calling + thinking response handling. Then implement `openai.ts`. No live API calls.
5. **AI player** — Tests for prompt assembly, tool call → TurnAction mapping using a mock `ModelAdapter`. Then implement `ai-player.ts` + `personalities.ts` + `prompts/system.ts`.
6. **Game engine** — Tests for round progression, turn execution, phase transitions. Mock adapter + mock player interface (both AI and human players implement a common `Player` interface so the engine doesn't care). Then implement `engine.ts`.
7. **CLI UI** — `renderer.ts`, `input.ts`, `human-player.ts`. Light testing where feasible.
8. **Wire together** — `bin/play.ts`. User will manually test with a real API key.

## Verification

- `npx vitest` — all unit tests pass (entirely mock-based, no API key needed)
- Verify via tests: AI tool calls map correctly to TurnActions
- Verify via tests: thinking tokens stripped from adapter responses
- Verify via tests: PM content only visible to participants, narration visible to all
- Verify via tests: voting correctly eliminates players, both win conditions trigger
- Verify via tests: variable agent count works (2, 5, 7)
- Manual play-test: user plugs in `OPENAI_API_KEY` and runs `npx tsx bin/play.ts`
