CREATE TABLE `lectures` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`title` text NOT NULL,
	`zoom` text NOT NULL,
	`start` integer NOT NULL,
	`end` integer NOT NULL,
	`closed` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `owner_idx` ON `lectures` (`owner`);--> statement-breakpoint
CREATE TABLE `records` (
	`lecture` text NOT NULL,
	`matric` text NOT NULL,
	`name` text NOT NULL,
	`dept` text NOT NULL,
	`stamp` integer NOT NULL,
	PRIMARY KEY(`lecture`, `matric`),
	FOREIGN KEY (`lecture`) REFERENCES `lectures`(`id`) ON UPDATE no action ON DELETE no action
);
