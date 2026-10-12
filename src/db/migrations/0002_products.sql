CREATE TABLE `off_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`barcode` text NOT NULL,
	`status` text NOT NULL,
	`name` text,
	`brand` text,
	`basis` text,
	`needs_preparation` integer DEFAULT false NOT NULL,
	`energy_kcal` real,
	`protein_g` real,
	`fat_g` real,
	`carbs_total_g` real,
	`carbs_avail_g` real,
	`fiber_g` real,
	`sugars_g` real,
	`sat_fat_g` real,
	`sodium_mg` real,
	`fetched_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `off_cache_barcode` ON `off_cache` (`barcode`);--> statement-breakpoint
ALTER TABLE `custom_foods` ADD `serving_amount` real;--> statement-breakpoint
ALTER TABLE `custom_foods` ADD `linked_origin` text;--> statement-breakpoint
ALTER TABLE `custom_foods` ADD `linked_food_key` text;--> statement-breakpoint
CREATE INDEX `custom_foods_barcode` ON `custom_foods` (`barcode`);