CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`household_id` text,
	`author_name` text NOT NULL,
	`rating` integer,
	`kind` text NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`page` text,
	`status` text DEFAULT 'nouveau' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `feedback_created_idx` ON `feedback` (`created_at`);--> statement-breakpoint
ALTER TABLE `users` ADD `feedback_asked_at` integer;