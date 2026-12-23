ALTER TABLE `feedback` ADD `author_unread` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `feedback_user_idx` ON `feedback` (`user_id`);