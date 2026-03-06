import type { ToolDefinition } from "./adapter.js";

export interface SendGroupMessageAction {
  type: "send_group_message";
  message: string;
}

export interface SendPrivateMessageAction {
  type: "send_private_message";
  to: string;
  message: string;
}

export interface CallVoteAction {
  type: "call_vote";
}

export type TurnAction =
  | SendGroupMessageAction
  | SendPrivateMessageAction
  | CallVoteAction;

export const turnActionTools: ToolDefinition[] = [
  {
    name: "send_group_message",
    description: "Send a message to all players in the group chat.",
    parameters: {
      type: "object",
      properties: {
        message: {
          type: "string",
          description: "The message to send to the group.",
        },
      },
      required: ["message"],
      additionalProperties: false,
    },
  },
  {
    name: "send_private_message",
    description: "Send a private message to a specific player.",
    parameters: {
      type: "object",
      properties: {
        to: {
          type: "string",
          description: "The display name of the player to message.",
        },
        message: {
          type: "string",
          description: "The private message to send.",
        },
      },
      required: ["to", "message"],
      additionalProperties: false,
    },
  },
  {
    name: "call_vote",
    description:
      "Call for an elimination vote. All players will vote on who to eliminate.",
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
];

export const castVoteTool: ToolDefinition = {
  name: "cast_vote",
  description: "Cast your vote to eliminate a player.",
  parameters: {
    type: "object",
    properties: {
      target: {
        type: "string",
        description: "The display name of the player you want to eliminate.",
      },
    },
    required: ["target"],
    additionalProperties: false,
  },
};
