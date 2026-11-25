CREATE TABLE `short_link_clicks` (
	`short_link_id` text NOT NULL,
	`day` text NOT NULL,
	`referrer_host` text DEFAULT '' NOT NULL,
	`clicks` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`short_link_id`) REFERENCES `short_links`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `short_link_clicks_bucket_unique` ON `short_link_clicks` (`short_link_id`,`day`,`referrer_host`);--> statement-breakpoint
CREATE TABLE `short_links` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`slug` text NOT NULL,
	`destination` text NOT NULL,
	`title` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `short_links_slug_unique` ON `short_links` (`slug`);--> statement-breakpoint
CREATE INDEX `short_links_profile_idx` ON `short_links` (`profile_id`);