CREATE TABLE `bugs` (
	`id` integer PRIMARY KEY NOT NULL,
	`reporter_id` integer NOT NULL,
	`reporter_name` text NOT NULL,
	`what` text NOT NULL,
	`page` text,
	`browser` text,
	`status` text DEFAULT 'new' NOT NULL,
	`created_at` integer NOT NULL,
	`picture` blob
);
--> statement-breakpoint
CREATE INDEX `bugs_by_reporter` ON `bugs` (`reporter_id`);