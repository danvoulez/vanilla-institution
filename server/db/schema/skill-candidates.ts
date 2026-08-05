import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { processes } from "./processes";

export const skillCandidates = sqliteTable("skill_candidates", {
  id: text("id").primaryKey(),
  processId: text("process_id")
    .references(() => processes.id, { onDelete: "set null" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull(),
  skillMarkdown: text("skill_markdown").notNull(),
  status: text("status").notNull().default("draft"),
  reviewNotes: text("review_notes"),
  version: text("version"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())
    .notNull(),
}, (table) => [
  index("skill_candidates_status_idx").on(table.status),
  index("skill_candidates_process_idx").on(table.processId),
]);
