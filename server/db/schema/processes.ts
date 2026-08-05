import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { threads } from "./threads";

export const processes = sqliteTable("processes", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  threadId: text("thread_id").references(() => threads.id, { onDelete: "set null" }),
  rootSessionId: text("root_session_id"),
  problem: text("problem").notNull(),
  mode: text("mode").notNull(),
  skillRef: text("skill_ref"),
  skillVersion: text("skill_version"),
  skillHash: text("skill_hash"),
  skillSnapshot: text("skill_snapshot"),
  currentState: text("current_state"),
  status: text("status").notNull().default("open"),
  openedAt: integer("opened_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  closedAt: integer("closed_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())
    .notNull(),
}, (table) => [
  index("processes_user_status_idx").on(table.userId, table.status),
  index("processes_thread_idx").on(table.threadId),
]);
