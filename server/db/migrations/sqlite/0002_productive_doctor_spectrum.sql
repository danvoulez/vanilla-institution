CREATE TABLE `process_events` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`event_type` text NOT NULL,
	`event_key` text NOT NULL,
	`process_id` text,
	`ingested_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `process_events_session_key_idx` ON `process_events` (`session_id`,`event_key`);--> statement-breakpoint
CREATE INDEX `process_events_process_idx` ON `process_events` (`process_id`);