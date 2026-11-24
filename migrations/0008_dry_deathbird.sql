DROP INDEX `profiles_owner_unique`;--> statement-breakpoint
CREATE INDEX `profiles_owner_idx` ON `profiles` (`owner_id`);
