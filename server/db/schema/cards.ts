import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { processes } from "./processes";

export const cards = sqliteTable("cards", {
  id: text("id").primaryKey(),
  processId: text("process_id")
    .notNull()
    .references(() => processes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull().default("open"),
  responsibleId: text("responsible_id"),
  responsibleRole: text("responsible_role"),
  skillRef: text("skill_ref"),
  latestActId: text("latest_act_id"),
  nextAction: text("next_action"),
  projection: text("projection", { mode: "json" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())
    .notNull(),
}, (table) => [
  index("cards_process_idx").on(table.processId),
  index("cards_status_idx").on(table.status),
]);
