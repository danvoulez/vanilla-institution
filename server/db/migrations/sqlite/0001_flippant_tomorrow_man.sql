CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`process_id` text NOT NULL,
	`title` text NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`responsible_id` text,
	`responsible_role` text,
	`skill_ref` text,
	`latest_act_id` text,
	`next_action` text,
	`projection` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`process_id`) REFERENCES `processes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `cards_process_idx` ON `cards` (`process_id`);--> statement-breakpoint
CREATE INDEX `cards_status_idx` ON `cards` (`status`);--> statement-breakpoint
CREATE TABLE `employee_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`process_id` text NOT NULL,
	`child_session_id` text,
	`subagent_id` text,
	`role` text NOT NULL,
	`responsible_id` text,
	`task` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`result` text,
	`started_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`process_id`) REFERENCES `processes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `employee_runs_process_idx` ON `employee_runs` (`process_id`);--> statement-breakpoint
CREATE INDEX `employee_runs_status_idx` ON `employee_runs` (`status`);--> statement-breakpoint
CREATE TABLE `process_acts` (
	`id` text PRIMARY KEY NOT NULL,
	`process_id` text NOT NULL,
	`source_session_id` text,
	`source_event_id` text,
	`type` text NOT NULL,
	`actor_type` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_role` text,
	`payload` text,
	`previous_act_hash` text,
	`hash` text,
	`admitted_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`process_id`) REFERENCES `processes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `process_acts_process_idx` ON `process_acts` (`process_id`,`admitted_at`);--> statement-breakpoint
CREATE TABLE `processes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`thread_id` text,
	`root_session_id` text,
	`problem` text NOT NULL,
	`mode` text NOT NULL,
	`skill_ref` text,
	`skill_version` text,
	`status` text DEFAULT 'open' NOT NULL,
	`opened_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`closed_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`thread_id`) REFERENCES `threads`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `processes_user_status_idx` ON `processes` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `processes_thread_idx` ON `processes` (`thread_id`);--> statement-breakpoint
CREATE TABLE `skill_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`process_id` text,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`skill_markdown` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`review_notes` text,
	`version` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`process_id`) REFERENCES `processes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `skill_candidates_status_idx` ON `skill_candidates` (`status`);--> statement-breakpoint
CREATE INDEX `skill_candidates_process_idx` ON `skill_candidates` (`process_id`);
