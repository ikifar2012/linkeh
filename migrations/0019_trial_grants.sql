CREATE TABLE `trial_grants` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `user`(`id`) ON DELETE cascade,
  `granted_by` text REFERENCES `user`(`id`) ON DELETE SET NULL,
  `granted_at` integer NOT NULL,
  `expires_at` integer NOT NULL,
  `revoked_at` integer,
  `revoked_by` text REFERENCES `user`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX `trial_grants_user_expiry_idx` ON `trial_grants` (`user_id`, `expires_at`);
