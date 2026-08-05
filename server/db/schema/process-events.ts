import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const processEvents = sqliteTable("process_events", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  eventType: text("event_type").notNull(),
  eventKey: text("event_key").notNull(),
  processId: text("process_id"),
  ingestedAt: integer("ingested_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [
  index("process_events_session_key_idx").on(table.sessionId, table.eventKey),
  index("process_events_process_idx").on(table.processId),
]);
