CREATE TABLE `frequent_items` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`quantity` real,
	`unit` text DEFAULT 'piece' NOT NULL,
	`zone` text DEFAULT 'frigo' NOT NULL,
	`favorite` integer DEFAULT false NOT NULL,
	`times_bought` integer DEFAULT 0 NOT NULL,
	`last_bought_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `frequent_items_uq` ON `frequent_items` (`household_id`,`name_key`);