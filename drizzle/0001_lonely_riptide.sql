CREATE TABLE `activity_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int NOT NULL,
	`userId` int,
	`action` varchar(128) NOT NULL,
	`resourceType` varchar(64),
	`resourceId` int,
	`details` json,
	`ipAddress` varchar(45),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activity_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `app_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`appId` int NOT NULL,
	`userId` int NOT NULL,
	`workspaceId` int NOT NULL,
	`status` enum('pending','running','completed','failed','cancelled') NOT NULL DEFAULT 'pending',
	`input` json,
	`output` json,
	`error` text,
	`tokensUsed` int,
	`costUsd` decimal(10,6),
	`durationMs` int,
	`modelId` int,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `app_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `app_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`icon` varchar(64),
	`category` varchar(64),
	`systemPrompt` text,
	`inputSchema` json,
	`outputSchema` json,
	`config` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `app_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `apps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int NOT NULL,
	`creatorId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`slug` varchar(255) NOT NULL,
	`description` text,
	`icon` varchar(64),
	`category` varchar(64),
	`systemPrompt` text,
	`modelId` int,
	`inputSchema` json,
	`outputSchema` json,
	`config` json,
	`version` varchar(32) NOT NULL DEFAULT '1.0.0',
	`isPublished` boolean NOT NULL DEFAULT false,
	`isPublic` boolean NOT NULL DEFAULT false,
	`runCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `apps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `experiment_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`experimentId` int NOT NULL,
	`variantId` varchar(64) NOT NULL,
	`metric` varchar(128) NOT NULL,
	`value` decimal(15,6),
	`sampleSize` int,
	`confidence` decimal(5,4),
	`recordedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `experiment_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `experiments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int,
	`name` varchar(255) NOT NULL,
	`description` text,
	`targetKernel` varchar(64),
	`hypothesis` text,
	`variants` json,
	`metrics` json,
	`status` enum('draft','running','paused','completed','cancelled') NOT NULL DEFAULT 'draft',
	`trafficAllocation` json,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `experiments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `models` (
	`id` int AUTO_INCREMENT NOT NULL,
	`providerId` int NOT NULL,
	`modelId` varchar(255) NOT NULL,
	`displayName` varchar(255) NOT NULL,
	`description` text,
	`contextWindow` int,
	`maxOutputTokens` int,
	`inputPricePerMillion` decimal(10,4),
	`outputPricePerMillion` decimal(10,4),
	`capabilities` json,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `models_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `optimization_advice` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int,
	`targetKernel` varchar(64),
	`adviceType` varchar(128) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`impact` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`status` enum('pending','accepted','rejected','implemented') NOT NULL DEFAULT 'pending',
	`metrics` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `optimization_advice_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `providers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`type` enum('openai','anthropic','openrouter','ollama','custom') NOT NULL,
	`baseUrl` varchar(512),
	`apiKeyEncrypted` text,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`priority` int NOT NULL DEFAULT 0,
	`config` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `providers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `self_image_nodes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int,
	`nodeType` enum('kernel','component','function','resource') NOT NULL,
	`nodeId` varchar(128) NOT NULL,
	`parentId` int,
	`attributes` json,
	`healthScore` decimal(5,4),
	`lastUpdated` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `self_image_nodes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `telemetry_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int,
	`kernelId` varchar(64) NOT NULL,
	`eventType` varchar(128) NOT NULL,
	`payload` json,
	`durationMs` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `telemetry_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `telemetry_patterns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int,
	`patternType` varchar(128) NOT NULL,
	`kernelId` varchar(64),
	`description` text,
	`metrics` json,
	`confidence` decimal(5,4),
	`detectedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `telemetry_patterns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workflow_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workflowId` int NOT NULL,
	`userId` int NOT NULL,
	`workspaceId` int NOT NULL,
	`status` enum('pending','running','completed','failed','cancelled') NOT NULL DEFAULT 'pending',
	`input` json,
	`output` json,
	`variables` json,
	`error` text,
	`totalTokensUsed` int,
	`totalCostUsd` decimal(10,6),
	`durationMs` int,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workflow_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workflow_step_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workflowRunId` int NOT NULL,
	`nodeId` varchar(64) NOT NULL,
	`status` enum('pending','running','completed','failed','skipped') NOT NULL DEFAULT 'pending',
	`input` json,
	`output` json,
	`error` text,
	`tokensUsed` int,
	`costUsd` decimal(10,6),
	`durationMs` int,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workflow_step_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workflows` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int NOT NULL,
	`creatorId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`icon` varchar(64),
	`nodes` json,
	`edges` json,
	`variables` json,
	`config` json,
	`isPublished` boolean NOT NULL DEFAULT false,
	`isPublic` boolean NOT NULL DEFAULT false,
	`runCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workflows_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_members` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workspaceId` int NOT NULL,
	`userId` int NOT NULL,
	`role` enum('owner','admin','editor','viewer') NOT NULL DEFAULT 'viewer',
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_members_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`ownerId` int NOT NULL,
	`isPersonal` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspaces_id` PRIMARY KEY(`id`)
);
