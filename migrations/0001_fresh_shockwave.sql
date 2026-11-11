DROP INDEX `custom_domains_profile_idx`;--> statement-breakpoint
CREATE UNIQUE INDEX `custom_domains_profile_unique` ON `custom_domains` (`profile_id`);