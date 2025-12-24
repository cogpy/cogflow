import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, boolean, decimal } from "drizzle-orm/mysql-core";

// ============================================================================
// USERS & AUTHENTICATION
// ============================================================================

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ============================================================================
// WORKSPACES & TEAM COLLABORATION
// ============================================================================

export const workspaces = mysqlTable("workspaces", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  ownerId: int("ownerId").notNull(),
  isPersonal: boolean("isPersonal").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Workspace = typeof workspaces.$inferSelect;
export type InsertWorkspace = typeof workspaces.$inferInsert;

export const workspaceMembers = mysqlTable("workspace_members", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId").notNull(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ["owner", "admin", "editor", "viewer"]).default("viewer").notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
});

export type WorkspaceMember = typeof workspaceMembers.$inferSelect;
export type InsertWorkspaceMember = typeof workspaceMembers.$inferInsert;

// ============================================================================
// AI PROVIDERS & MODELS
// ============================================================================

export const providers = mysqlTable("providers", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  type: mysqlEnum("type", ["openai", "anthropic", "openrouter", "ollama", "custom"]).notNull(),
  baseUrl: varchar("baseUrl", { length: 512 }),
  apiKeyEncrypted: text("apiKeyEncrypted"),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  priority: int("priority").default(0).notNull(),
  config: json("config").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Provider = typeof providers.$inferSelect;
export type InsertProvider = typeof providers.$inferInsert;

export const models = mysqlTable("models", {
  id: int("id").autoincrement().primaryKey(),
  providerId: int("providerId").notNull(),
  modelId: varchar("modelId", { length: 255 }).notNull(),
  displayName: varchar("displayName", { length: 255 }).notNull(),
  description: text("description"),
  contextWindow: int("contextWindow"),
  maxOutputTokens: int("maxOutputTokens"),
  inputPricePerMillion: decimal("inputPricePerMillion", { precision: 10, scale: 4 }),
  outputPricePerMillion: decimal("outputPricePerMillion", { precision: 10, scale: 4 }),
  capabilities: json("capabilities").$type<string[]>(),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Model = typeof models.$inferSelect;
export type InsertModel = typeof models.$inferInsert;

// ============================================================================
// CUSTOM AI APPS
// ============================================================================

export const apps = mysqlTable("apps", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId").notNull(),
  creatorId: int("creatorId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }),
  category: varchar("category", { length: 64 }),
  systemPrompt: text("systemPrompt"),
  modelId: int("modelId"),
  inputSchema: json("inputSchema").$type<Record<string, unknown>>(),
  outputSchema: json("outputSchema").$type<Record<string, unknown>>(),
  config: json("config").$type<Record<string, unknown>>(),
  version: varchar("version", { length: 32 }).default("1.0.0").notNull(),
  isPublished: boolean("isPublished").default(false).notNull(),
  isPublic: boolean("isPublic").default(false).notNull(),
  runCount: int("runCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type App = typeof apps.$inferSelect;
export type InsertApp = typeof apps.$inferInsert;

export const appTemplates = mysqlTable("app_templates", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }),
  category: varchar("category", { length: 64 }),
  systemPrompt: text("systemPrompt"),
  inputSchema: json("inputSchema").$type<Record<string, unknown>>(),
  outputSchema: json("outputSchema").$type<Record<string, unknown>>(),
  config: json("config").$type<Record<string, unknown>>(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AppTemplate = typeof appTemplates.$inferSelect;
export type InsertAppTemplate = typeof appTemplates.$inferInsert;

// ============================================================================
// WORKFLOWS
// ============================================================================

export const workflows = mysqlTable("workflows", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId").notNull(),
  creatorId: int("creatorId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }),
  nodes: json("nodes").$type<WorkflowNode[]>(),
  edges: json("edges").$type<WorkflowEdge[]>(),
  variables: json("variables").$type<WorkflowVariable[]>(),
  config: json("config").$type<Record<string, unknown>>(),
  isPublished: boolean("isPublished").default(false).notNull(),
  isPublic: boolean("isPublic").default(false).notNull(),
  runCount: int("runCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Workflow = typeof workflows.$inferSelect;
export type InsertWorkflow = typeof workflows.$inferInsert;

export interface WorkflowNode {
  id: string;
  type: "start" | "end" | "ai" | "condition" | "loop" | "transform" | "http" | "code";
  position: { x: number; y: number };
  data: Record<string, unknown>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  condition?: string;
}

export interface WorkflowVariable {
  name: string;
  type: "string" | "number" | "boolean" | "object" | "array";
  defaultValue?: unknown;
}

// ============================================================================
// EXECUTION RUNS
// ============================================================================

export const appRuns = mysqlTable("app_runs", {
  id: int("id").autoincrement().primaryKey(),
  appId: int("appId").notNull(),
  userId: int("userId").notNull(),
  workspaceId: int("workspaceId").notNull(),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed", "cancelled"]).default("pending").notNull(),
  input: json("input").$type<Record<string, unknown>>(),
  output: json("output").$type<Record<string, unknown>>(),
  error: text("error"),
  tokensUsed: int("tokensUsed"),
  costUsd: decimal("costUsd", { precision: 10, scale: 6 }),
  durationMs: int("durationMs"),
  modelId: int("modelId"),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AppRun = typeof appRuns.$inferSelect;
export type InsertAppRun = typeof appRuns.$inferInsert;

export const workflowRuns = mysqlTable("workflow_runs", {
  id: int("id").autoincrement().primaryKey(),
  workflowId: int("workflowId").notNull(),
  userId: int("userId").notNull(),
  workspaceId: int("workspaceId").notNull(),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed", "cancelled"]).default("pending").notNull(),
  input: json("input").$type<Record<string, unknown>>(),
  output: json("output").$type<Record<string, unknown>>(),
  variables: json("variables").$type<Record<string, unknown>>(),
  error: text("error"),
  totalTokensUsed: int("totalTokensUsed"),
  totalCostUsd: decimal("totalCostUsd", { precision: 10, scale: 6 }),
  durationMs: int("durationMs"),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type WorkflowRun = typeof workflowRuns.$inferSelect;
export type InsertWorkflowRun = typeof workflowRuns.$inferInsert;

export const workflowStepRuns = mysqlTable("workflow_step_runs", {
  id: int("id").autoincrement().primaryKey(),
  workflowRunId: int("workflowRunId").notNull(),
  nodeId: varchar("nodeId", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed", "skipped"]).default("pending").notNull(),
  input: json("input").$type<Record<string, unknown>>(),
  output: json("output").$type<Record<string, unknown>>(),
  error: text("error"),
  tokensUsed: int("tokensUsed"),
  costUsd: decimal("costUsd", { precision: 10, scale: 6 }),
  durationMs: int("durationMs"),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type WorkflowStepRun = typeof workflowStepRuns.$inferSelect;
export type InsertWorkflowStepRun = typeof workflowStepRuns.$inferInsert;

// ============================================================================
// AUTOGNOSIS TELEMETRY
// ============================================================================

export const telemetryEvents = mysqlTable("telemetry_events", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId"),
  kernelId: varchar("kernelId", { length: 64 }).notNull(),
  eventType: varchar("eventType", { length: 128 }).notNull(),
  payload: json("payload").$type<Record<string, unknown>>(),
  durationMs: int("durationMs"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TelemetryEvent = typeof telemetryEvents.$inferSelect;
export type InsertTelemetryEvent = typeof telemetryEvents.$inferInsert;

export const telemetryPatterns = mysqlTable("telemetry_patterns", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId"),
  patternType: varchar("patternType", { length: 128 }).notNull(),
  kernelId: varchar("kernelId", { length: 64 }),
  description: text("description"),
  metrics: json("metrics").$type<Record<string, unknown>>(),
  confidence: decimal("confidence", { precision: 5, scale: 4 }),
  detectedAt: timestamp("detectedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TelemetryPattern = typeof telemetryPatterns.$inferSelect;
export type InsertTelemetryPattern = typeof telemetryPatterns.$inferInsert;

export const selfImageNodes = mysqlTable("self_image_nodes", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId"),
  nodeType: mysqlEnum("nodeType", ["kernel", "component", "function", "resource"]).notNull(),
  nodeId: varchar("nodeId", { length: 128 }).notNull(),
  parentId: int("parentId"),
  attributes: json("attributes").$type<Record<string, unknown>>(),
  healthScore: decimal("healthScore", { precision: 5, scale: 4 }),
  lastUpdated: timestamp("lastUpdated").defaultNow().onUpdateNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SelfImageNode = typeof selfImageNodes.$inferSelect;
export type InsertSelfImageNode = typeof selfImageNodes.$inferInsert;

export const optimizationAdvice = mysqlTable("optimization_advice", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId"),
  targetKernel: varchar("targetKernel", { length: 64 }),
  adviceType: varchar("adviceType", { length: 128 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  impact: mysqlEnum("impact", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  status: mysqlEnum("status", ["pending", "accepted", "rejected", "implemented"]).default("pending").notNull(),
  metrics: json("metrics").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OptimizationAdvice = typeof optimizationAdvice.$inferSelect;
export type InsertOptimizationAdvice = typeof optimizationAdvice.$inferInsert;

// ============================================================================
// EVOLUTION KERNEL (K5-Evo)
// ============================================================================

export const experiments = mysqlTable("experiments", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId"),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  targetKernel: varchar("targetKernel", { length: 64 }),
  hypothesis: text("hypothesis"),
  variants: json("variants").$type<ExperimentVariant[]>(),
  metrics: json("metrics").$type<string[]>(),
  status: mysqlEnum("status", ["draft", "running", "paused", "completed", "cancelled"]).default("draft").notNull(),
  trafficAllocation: json("trafficAllocation").$type<Record<string, number>>(),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Experiment = typeof experiments.$inferSelect;
export type InsertExperiment = typeof experiments.$inferInsert;

export interface ExperimentVariant {
  id: string;
  name: string;
  description?: string;
  config: Record<string, unknown>;
  isControl: boolean;
}

export const experimentResults = mysqlTable("experiment_results", {
  id: int("id").autoincrement().primaryKey(),
  experimentId: int("experimentId").notNull(),
  variantId: varchar("variantId", { length: 64 }).notNull(),
  metric: varchar("metric", { length: 128 }).notNull(),
  value: decimal("value", { precision: 15, scale: 6 }),
  sampleSize: int("sampleSize"),
  confidence: decimal("confidence", { precision: 5, scale: 4 }),
  recordedAt: timestamp("recordedAt").defaultNow().notNull(),
});

export type ExperimentResult = typeof experimentResults.$inferSelect;
export type InsertExperimentResult = typeof experimentResults.$inferInsert;

// ============================================================================
// ACTIVITY LOG
// ============================================================================

export const activityLogs = mysqlTable("activity_logs", {
  id: int("id").autoincrement().primaryKey(),
  workspaceId: int("workspaceId").notNull(),
  userId: int("userId"),
  action: varchar("action", { length: 128 }).notNull(),
  resourceType: varchar("resourceType", { length: 64 }),
  resourceId: int("resourceId"),
  details: json("details").$type<Record<string, unknown>>(),
  ipAddress: varchar("ipAddress", { length: 45 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = typeof activityLogs.$inferInsert;
