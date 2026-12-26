CREATE TABLE `communications` (
	`id` integer PRIMARY KEY NOT NULL,
	`partner_id` integer NOT NULL,
	`author_id` integer NOT NULL,
	`type` text NOT NULL,
	`topic` text NOT NULL,
	`programme` text,
	`occurred_on` text NOT NULL,
	`notes` text NOT NULL,
	`import_id` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`partner_id`) REFERENCES `partnerships`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `communications_by_partner` ON `communications` (`partner_id`,`occurred_on`);--> statement-breakpoint
CREATE INDEX `communications_by_import` ON `communications` (`import_id`) WHERE "communications"."import_id" is not null;--> statement-breakpoint
CREATE TABLE `exchange` (
	`host_id` integer PRIMARY KEY NOT NULL,
	`host_mc_id` integer NOT NULL,
	`months` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exchange_by_mc` ON `exchange` (`host_mc_id`);--> statement-breakpoint
CREATE TABLE `follow_ups` (
	`id` integer PRIMARY KEY NOT NULL,
	`communication_id` integer NOT NULL,
	`what` text NOT NULL,
	`assignee_id` integer NOT NULL,
	`due_on` text NOT NULL,
	`completed_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`communication_id`) REFERENCES `communications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `follow_ups_open` ON `follow_ups` (`due_on`) WHERE "follow_ups"."completed_at" is null;--> statement-breakpoint
CREATE INDEX `follow_ups_by_communication` ON `follow_ups` (`communication_id`);--> statement-breakpoint
CREATE TABLE `members` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`last_seen_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `partnerships` (
	`id` integer PRIMARY KEY NOT NULL,
	`gv` text,
	`gta` text,
	`gte` text,
	`last_on` text,
	`approved` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
