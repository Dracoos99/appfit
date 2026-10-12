CREATE TABLE `water_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`date` text NOT NULL,
	`amount_ml` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `water_log_date` ON `water_log` (`date`);