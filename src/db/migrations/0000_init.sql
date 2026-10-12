CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`start_date` text NOT NULL,
	`goal_type` text NOT NULL,
	`rate_pct` real,
	`target_kcal` real NOT NULL,
	`macro_mode` text NOT NULL,
	`protein_g` real NOT NULL,
	`fat_g` real NOT NULL,
	`carbs_g` real NOT NULL,
	`fiber_g` real NOT NULL,
	`protein_g_per_kg` real,
	`protein_pct` real,
	`fat_pct` real,
	`carbs_pct` real,
	`input_sex` text NOT NULL,
	`input_age` integer NOT NULL,
	`input_weight_kg` real NOT NULL,
	`input_height_cm` real NOT NULL,
	`input_body_fat_pct` real,
	`input_activity_level` text NOT NULL,
	`formula` text NOT NULL,
	`bmr` real NOT NULL,
	`tdee` real NOT NULL,
	`requested_adjustment` real NOT NULL,
	`adjustments` text NOT NULL,
	`notes` text NOT NULL,
	`actual_rate_kg_per_week` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `goals_created_at` ON `goals` (`created_at`);--> statement-breakpoint
CREATE TABLE `profile` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`sex` text NOT NULL,
	`birth_date` text NOT NULL,
	`height_cm` real NOT NULL,
	`body_fat_pct` real,
	`activity_level` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`key` text NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `settings_key` ON `settings` (`key`);--> statement-breakpoint
CREATE TABLE `weight_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`date` text NOT NULL,
	`weight_kg` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `weight_log_date` ON `weight_log` (`date`);