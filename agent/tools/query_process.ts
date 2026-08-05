import { defineTool } from "eve/tools";
import { z } from "zod";
import { getProcessRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Query the current state of a process — its record, admitted acts (append-only history), " +
    "cards (work projections), and employee runs. Use this to understand where a process is, " +
    "what has happened, and what needs to happen next. Returns both human-readable and JSON-structured data.",
  inputSchema: z.object({
    userId: z.string().min(1).describe("The authenticated user id"),
    processId: z.string().uuid().describe("The process to query"),
  }),
  async execute({ userId, processId }) {
    const result = await getProcessRemote(userId, processId);
    if (!result) {
      return { error: "Process not found" };
    }

    const { process, acts, cards, employeeRuns } = result;

    const humanSummary = [
      `Process: ${process.problem}`,
      `Mode: ${process.mode}`,
      `Status: ${process.status}`,
      `Opened: ${new Date(process.openedAt).toISOString()}`,
      "",
      `Acts: ${acts.length} admitted`,
      `Cards: ${cards.length}`,
      `Employee runs: ${employeeRuns.length}`,
      "",
      "Cards:",
      ...cards.map(c => `  [${c.status}] ${c.title} — responsible: ${c.responsibleRole ?? "unassigned"}${c.nextAction ? ` — next: ${c.nextAction}` : ""}`),
    ].join("\n");

    return {
      process,
      acts,
      cards,
      employeeRuns,
      humanSummary,
    };
  },
});
