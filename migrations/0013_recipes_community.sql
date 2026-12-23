ALTER TABLE `recipes` ADD `community_at` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `community_author` text;--> statement-breakpoint
ALTER TABLE `recipes` ADD `community_photo_key` text;--> statement-breakpoint
ALTER TABLE `recipes` ADD `copied_from` text;--> statement-breakpoint
CREATE INDEX `recipes_community_idx` ON `recipes` (`community_at`);