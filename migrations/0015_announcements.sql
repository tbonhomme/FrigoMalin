CREATE TABLE `announcement_views` (
	`announcement_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	PRIMARY KEY(`announcement_id`, `user_id`),
	FOREIGN KEY (`announcement_id`) REFERENCES `announcements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text,
	`author_name` text,
	`title` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`button_label` text,
	`button_url` text,
	`starts_at` integer NOT NULL,
	`ends_at` integer,
	`stopped_at` integer,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `announcements_starts_idx` ON `announcements` (`starts_at`);--> statement-breakpoint
CREATE INDEX `announcements_household_idx` ON `announcements` (`household_id`);