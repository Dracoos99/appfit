CREATE TABLE `custom_foods` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`brand` text,
	`barcode` text,
	`basis` text NOT NULL,
	`energy_kcal` real,
	`protein_g` real,
	`fat_g` real,
	`carbs_total_g` real,
	`carbs_avail_g` real,
	`fiber_g` real,
	`sugars_g` real,
	`sat_fat_g` real,
	`sodium_mg` real
);
--> statement-breakpoint
CREATE TABLE `day_status` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`date` text NOT NULL,
	`complete` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `day_status_date` ON `day_status` (`date`);--> statement-breakpoint
CREATE TABLE `diary_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`date` text NOT NULL,
	`meal` text NOT NULL,
	`origin` text NOT NULL,
	`food_key` text,
	`name` text NOT NULL,
	`brand` text,
	`group_code` text,
	`quality` text,
	`basis` text NOT NULL,
	`amount` real,
	`energy_kcal` real,
	`protein_g` real,
	`fat_g` real,
	`carbs_total_g` real,
	`carbs_avail_g` real,
	`fiber_g` real,
	`sugars_g` real,
	`sat_fat_g` real,
	`sodium_mg` real
);
--> statement-breakpoint
CREATE INDEX `diary_entries_date` ON `diary_entries` (`date`);--> statement-breakpoint
CREATE TABLE `favorites` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`origin` text NOT NULL,
	`food_key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `favorites_food` ON `favorites` (`origin`,`food_key`);