CREATE TABLE `billing_orders` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `user`(`id`) ON DELETE cascade,
  `email` text NOT NULL,
  `price_id` text NOT NULL,
  `interval` text NOT NULL,
  `state` text NOT NULL,
  `stripe_customer_id` text,
  `stripe_session_id` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_orders_stripe_session_id_unique` ON `billing_orders` (`stripe_session_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_orders_pending_user_unique` ON `billing_orders` (`user_id`) WHERE `state` in ('creating', 'open');
--> statement-breakpoint
CREATE INDEX `billing_orders_user_idx` ON `billing_orders` (`user_id`);
