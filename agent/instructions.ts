import { defineDynamic, defineInstructions } from "eve/instructions";
import type { DynamicResolveContext } from "eve/instructions";
import { BASE_INSTRUCTIONS } from "./lib/base-instructions.js";
import { buildUserContextPrompt, fetchUserContext } from "./lib/memory-internal.js";

const IMESSAGE_INSTRUCTIONS = `

# iMessage (Sendblue)

- This conversation is over iMessage. There is no browser UI for tool approvals in this thread.
- Answer the user's question directly. Use tools when relevant.
- Do **not** call \`save_memory\` unless the user explicitly asks you to remember or save something.
- If they want to update long-term memory, tell them to edit **Settings → Profile** on the web app.
- If they want to open or check a process, tell them to use the web app for full card and timeline views.`;

function instructionsForChannel(kind: string | undefined, base: string) {
  if (kind === "sendblue") {
    return `${base}${IMESSAGE_INSTRUCTIONS}`;
  }
  return base;
}

/**
 * Tools receive only their own arguments — no session handle. The process driver
 * correlates events by session id, so the session id has to reach the model here
 * for it to pass on to `open_process` and `submit_process_event`.
 */
function sessionContextBlock(sessionId: string, userId?: string) {
  return [
    "# Session context",
    "",
    `- Eve session id: \`${sessionId}\``,
    ...(userId ? [`- Authenticated user id: \`${userId}\``] : []),
    "",
    "Pass the session id as `sessionId` to `open_process` and `submit_process_event`.",
    "Without it the process driver cannot attribute this conversation's events to the process.",
    userId ? "Use the user id above for any tool that takes `userId`. Never guess one." : "",
  ].filter(Boolean).join("\n");
}

export default defineDynamic({
  events: {
    "session.started": async (_event, ctx: DynamicResolveContext) => {
      const principalId = ctx.session.auth.current?.principalId;
      const userId = principalId && !principalId.startsWith("eve:") ? principalId : undefined;

      const sections = [
        BASE_INSTRUCTIONS,
        sessionContextBlock(ctx.session.id, userId),
      ];

      if (userId) {
        const context = await fetchUserContext(userId);
        if (context) {
          sections.push(buildUserContextPrompt(context));
        }
      }

      return defineInstructions({
        markdown: instructionsForChannel(ctx.channel.kind, sections.join("\n\n---\n\n")),
      });
    },
  },
});
