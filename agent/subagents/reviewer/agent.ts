import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Reviewer — reviews a checkpoint or submitted work without silently rewriting it. " +
    "Use to accept, return, reject, or escalate a responsible's output.",
  model: "anthropic/claude-sonnet-4.6",
  modelOptions: {
    providerOptions: {
      anthropic: {
        thinking: {
          type: "enabled",
          budgetTokens: 2048,
        },
      },
    },
  },
});
