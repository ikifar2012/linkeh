DROP INDEX `short_links_slug_unique`;--> statement-breakpoint
CREATE UNIQUE INDEX `short_links_profile_slug_unique` ON `short_links` (`profile_id`, `slug`);
