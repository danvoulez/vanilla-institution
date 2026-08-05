import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { processes } from "./processes";

export const employeeRuns = sqliteTable("employee_runs", {
  id: text("id").primaryKey(),
  processId: text("process_id")
    .notNull()
    .references(() => processes.id, { onDelete: "cascade" }),
  childSessionId: text("child_session_id"),
  subagentId: text("subagent_id"),
  role: text("role").notNull(),
  responsibleId: text("responsible_id"),
  task: text("task").notNull(),
  status: text("status").notNull().default("pending"),
  result: text("result", { mode: "json" }),
  startedAt: integer("started_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
}, (table) => [
  index("employee_runs_process_idx").on(table.processId),
  index("employee_runs_status_idx").on(table.status),
]);
