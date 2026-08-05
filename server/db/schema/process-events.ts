import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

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
  // Unique, not just indexed: this constraint *is* the exactly-once guarantee.
  // The reducer claims an event by inserting here, so a duplicate delivery loses
  // the race at the database instead of racing a check-then-insert in the app.
  uniqueIndex("process_events_session_key_idx").on(table.sessionId, table.eventKey),
  index("process_events_process_idx").on(table.processId),
]);
