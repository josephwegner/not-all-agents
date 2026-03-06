export type PlayerRole = "ai" | "human";

export interface Player {
  id: string;
  displayName: string;
  role: PlayerRole;
  personality: string | null;
  eliminated: boolean;
}

export interface PublicMessage {
  type: "public";
  from: string; // player id
  message: string;
}

export interface PrivateMessage {
  type: "private";
  from: string;
  to: string;
  message: string;
}

export interface PrivateMessageNarration {
  type: "narration";
  from: string;
  to: string;
}

export type GameMessage = PublicMessage | PrivateMessage | PrivateMessageNarration;

export type GamePhase = "playing" | "voting" | "ended";

export type GameWinner = "ai" | "human" | null;

export interface GameState {
  players: Player[];
  turnOrder: string[]; // player ids
  messages: GameMessage[];
  votes: Map<string, string>; // voter id -> target id
  phase: GamePhase;
  round: number;
  currentTurnIndex: number;
  winner: GameWinner;
}
