import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Operator — performs bounded work delegated by the institution and returns structured output. " +
    "Use for investigation, analysis, drafting, code execution, or any task that produces a deliverable.",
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
