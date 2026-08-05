import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { processes } from "./processes";

export const processActs = sqliteTable("process_acts", {
  id: text("id").primaryKey(),
  processId: text("process_id")
    .notNull()
    .references(() => processes.id, { onDelete: "cascade" }),
  sourceSessionId: text("source_session_id"),
  sourceEventId: text("source_event_id"),
  type: text("type").notNull(),
  actorType: text("actor_type").notNull(),
  actorId: text("actor_id").notNull(),
  actorRole: text("actor_role"),
  payload: text("payload", { mode: "json" }),
  previousActHash: text("previous_act_hash"),
  hash: text("hash"),
  admittedAt: integer("admitted_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [
  index("process_acts_process_idx").on(table.processId, table.admittedAt),
]);
