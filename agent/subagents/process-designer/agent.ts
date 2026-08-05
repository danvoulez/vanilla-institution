import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Process designer — converts a successful exploratory process path into a Skill candidate. " +
    "Use to generalize what worked into a reusable procedure.",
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
