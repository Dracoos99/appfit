CREATE TABLE `recipe_items` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`recipe_id` text NOT NULL,
	`origin` text NOT NULL,
	`food_key` text NOT NULL,
	`amount` real NOT NULL,
	`position` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `recipe_items_recipe` ON `recipe_items` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`servings` integer NOT NULL,
	`final_cooked_grams` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `saved_servings` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`origin` text NOT NULL,
	`food_key` text NOT NULL,
	`label` text NOT NULL,
	`amount` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `saved_servings_food` ON `saved_servings` (`origin`,`food_key`);