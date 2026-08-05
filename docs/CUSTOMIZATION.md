# Customization Guide

> Back to [README](../README.md) | See also: [Environment](./ENVIRONMENT.md), [Architecture](./ARCHITECTURE.md)

The Vanilla Institution Template ships as a neutral, configurable institution. This guide covers how to fork and make it yours.

## 1. Rename your institution

### Branding metadata

Edit [`shared/agent.ts`](../shared/agent.ts):

```typescript
export const agent = {
  name: "My Institution",
  slug: "my-institution",
  tagline: "An executable institution",
  description: "Opens processes, delegates work, records acts, and learns procedures.",
  avatar: {
    icon: "i-lucide-building-2", // or any Lucide icon
  },
} as const;
```

Also update site metadata in [`app/app.config.ts`](../app/app.config.ts) (`site.name`, `site.title`, `site.description`, `site.tagline`).

Replace branding assets in [`public/`](../public/):

| File | Purpose |
|------|---------|
| `banner.png` | README hero banner |
| `og.png` | Open Graph / Twitter card preview |
| `favicon.ico` | Browser tab icon |

Use your own design files when ready — keep them in `public/` and update `site.ogImage` in [`app/app.config.ts`](../app/app.config.ts) if the path changes.

This name appears in the navbar, settings, and integration cards.

### Institutional instructions

Edit [`agent/lib/base-instructions.ts`](../agent/lib/base-instructions.ts) — institutional identity, tone, tool usage rules, process/act/checkpoint behavior.

### Package metadata

Update [`package.json`](../package.json) `name`, `description`, and `repository` if you publish your fork.

## 2. Change the AI model

Edit [`agent/agent.ts`](../agent/agent.ts):

```typescript
export default defineAgent({
  model: "anthropic/claude-sonnet-4.6", // change provider/model
  // ...
});
```

Subagent models are configured separately in `agent/subagents/<id>/agent.ts`.

See Eve docs for supported models and provider options.

## 3. Memory categories

Categories are defined in [`shared/types/memory.ts`](../shared/types/memory.ts):

- `MEMORY_CATEGORIES` — enum values
- `MEMORY_CATEGORY_LABELS` — UI labels
- `MEMORY_CATEGORY_HEADERS` — import parser aliases

If you add or rename categories, also update:

- [`shared/memory/export-prompt.ts`](../shared/memory/export-prompt.ts) — ChatGPT export prompt
- [`agent/tools/save_memory.ts`](../agent/tools/save_memory.ts) — imports categories from shared types

Each category stores **one prose block**. Saves replace the entire block, not partial deltas.

Memory is user context (personal preferences), not institutional records. Process acts and history live in the `process_acts` table.

## 4. Add a tool

1. Create `agent/tools/my-tool.ts` using Eve's `defineTool`
2. Eve auto-discovers tools from `agent/tools/` — no registration needed
3. Add a UI component in `app/components/chat/tool/` if the tool needs custom rendering
4. Wire the component in [`app/components/chat/message/MessageContentEve.vue`](../app/components/chat/message/MessageContentEve.vue)

See existing institutional tools: [`agent/tools/open_process.ts`](../agent/tools/open_process.ts), [`agent/tools/admit_process_act.ts`](../agent/tools/admit_process_act.ts), [`agent/tools/save_memory.ts`](../agent/tools/save_memory.ts).

## 5. Add a Skill

Skills are markdown files with YAML frontmatter in [`agent/skills/<name>/SKILL.md`](../agent/skills/). Eve auto-discovers them.

```markdown
---
description: One-line description of when to use this Skill.
---

Use when [trigger condition].

Steps:
1. [first step]
2. [second step]
...

Rules:
- [constraints]
```

See existing skills: [`problem-intake`](../agent/skills/problem-intake/SKILL.md), [`exploratory-process`](../agent/skills/exploratory-process/SKILL.md), [`checkpoint-review`](../agent/skills/checkpoint-review/SKILL.md), [`skill-promotion`](../agent/skills/skill-promotion/SKILL.md).

## 6. Add a subagent (employee role)

1. Create `agent/subagents/<role>/agent.ts` with `defineAgent`
2. Add `agent/subagents/<role>/instructions.md` with role-specific instructions
3. Eve auto-discovers subagents from `agent/subagents/`

See existing subagents: [`operator`](../agent/subagents/operator/), [`reviewer`](../agent/subagents/reviewer/), [`process-designer`](../agent/subagents/process-designer/).

## 7. Integrations

### GitHub

Uses Vercel Connect OAuth and [@github-tools/sdk/eve](https://github-tools.com/frameworks/eve). Connector UID: [`shared/connect.ts`](../shared/connect.ts) (`GITHUB_CONNECTOR`), registry: [`server/connectors.ts`](../server/connectors.ts), tools: [`agent/tools/github.ts`](../agent/tools/github.ts).

1. Create a GitHub connector in Vercel Connect
2. Update `GITHUB_CONNECTOR` in [`shared/connect.ts`](../shared/connect.ts) if it differs from `vercel connect list`
3. Open **Settings → Integrations** and connect
4. Ask about repos, PRs, or issues in chat

### Linear

Uses Vercel Connect MCP (`mcp.linear.app/linear`). Connection logic: [`agent/connections/linear.ts`](../agent/connections/linear.ts).

1. Create a Linear MCP connector in Vercel Connect
2. Open **Settings → Integrations** and connect
3. Ask about issues in chat

### Slack

1. Create a Slack connector in Vercel Connect
2. Replace the slug in [`agent/channels/slack.ts`](../agent/channels/slack.ts):

```typescript
credentials: connectSlackCredentials("slack/your-slug"),
```

3. Connect in **Settings → Integrations**
4. Link accounts: generate a code in the app, then DM `link <code>` to the bot

Slack linking uses the internal API — `INTERNAL_API_SECRET` must be set.

### Sendblue (iMessage)

Reach the institution over iMessage via [Sendblue](https://chat-sdk.dev/adapters/vendor-official/sendblue). Channel logic: [`agent/channels/sendblue.ts`](../agent/channels/sendblue.ts).

1. Create a Sendblue account and copy API credentials + assigned number from the [dashboard](https://dashboard.sendblue.com)
2. Set `SENDBLUE_*` env vars on the **eve** service — see [Environment](./ENVIRONMENT.md#sendblue-imessage-optional)
3. Point the Sendblue receive webhook at `https://<your-domain>/_eve_internal/eve/eve/v1/sendblue/webhook`
4. Users add their E.164 phone number in **Settings → Profile**, then message the Sendblue number from that phone

Phone linking uses the internal API (`GET /api/internal/phone/link`) — `INTERNAL_API_SECRET` must be set.

## 8. Theme the UI

- Global styles: [`app/assets/css/main.css`](../app/assets/css/main.css)
- Nuxt UI config: [`app/app.config.ts`](../app/app.config.ts)
- Layout and navigation: [`app/layouts/default.vue`](../app/layouts/default.vue), [`app/components/Navbar.vue`](../app/components/Navbar.vue)

## 9. Deploy your fork

See [Quick Start](../README.md#quick-start) in the README. Remember:

- Dual services: `web` + `eve` ([`vercel.json`](../vercel.json))
- Same env vars on both services
- Run migrations for production database
