DROP INDEX IF EXISTS `process_events_session_key_idx`;--> statement-breakpoint
DELETE FROM `process_events` WHERE `id` NOT IN (
	SELECT MIN(`id`) FROM `process_events` GROUP BY `session_id`, `event_key`
);--> statement-breakpoint
CREATE UNIQUE INDEX `process_events_session_key_idx` ON `process_events` (`session_id`,`event_key`);
