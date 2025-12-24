import { eq, and, desc, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser, users,
  InsertWorkspace, workspaces, Workspace,
  InsertWorkspaceMember, workspaceMembers,
  InsertProvider, providers, Provider,
  InsertModel, models, Model,
  InsertApp, apps, App,
  InsertAppTemplate, appTemplates, AppTemplate,
  InsertWorkflow, workflows, Workflow,
  InsertAppRun, appRuns, AppRun,
  InsertWorkflowRun, workflowRuns,
  InsertWorkflowStepRun, workflowStepRuns,
  InsertTelemetryEvent, telemetryEvents,
  InsertTelemetryPattern, telemetryPatterns,
  InsertSelfImageNode, selfImageNodes,
  InsertOptimizationAdvice, optimizationAdvice,
  InsertExperiment, experiments,
  InsertExperimentResult, experimentResults,
  InsertActivityLog, activityLogs,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============================================================================
// USER OPERATIONS
// ============================================================================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const textFields = ["name", "email", "loginMethod"] as const;
  textFields.forEach(field => {
    const value = user[field];
    if (value !== undefined) {
      const normalized = value ?? null;
      (values as Record<string, unknown>)[field] = normalized;
      updateSet[field] = normalized;
    }
  });

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = 'admin';
    updateSet.role = 'admin';
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ============================================================================
// WORKSPACE OPERATIONS
// ============================================================================

export async function createWorkspace(data: InsertWorkspace): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(workspaces).values(data);
  return result[0].insertId;
}

export async function getWorkspaceById(id: number): Promise<Workspace | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(workspaces).where(eq(workspaces.id, id)).limit(1);
  return result[0];
}

export async function getWorkspacesForUser(userId: number): Promise<Workspace[]> {
  const db = await getDb();
  if (!db) return [];
  const memberWorkspaces = await db
    .select({ workspaceId: workspaceMembers.workspaceId })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.userId, userId));
  
  if (memberWorkspaces.length === 0) return [];
  
  const workspaceIds = memberWorkspaces.map(m => m.workspaceId);
  const result = await db.select().from(workspaces).where(
    sql`${workspaces.id} IN (${sql.join(workspaceIds.map(id => sql`${id}`), sql`, `)})`
  );
  return result;
}

export async function addWorkspaceMember(data: InsertWorkspaceMember): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(workspaceMembers).values(data);
}

export async function getWorkspaceMembers(workspaceId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(workspaceMembers).where(eq(workspaceMembers.workspaceId, workspaceId));
}

export async function getUserWorkspaceRole(userId: number, workspaceId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(workspaceMembers)
    .where(and(eq(workspaceMembers.userId, userId), eq(workspaceMembers.workspaceId, workspaceId)))
    .limit(1);
  return result[0]?.role;
}

export async function getOrCreatePersonalWorkspace(userId: number, userName?: string): Promise<Workspace> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Check for existing personal workspace
  const existing = await db.select().from(workspaces)
    .where(and(eq(workspaces.ownerId, userId), eq(workspaces.isPersonal, true)))
    .limit(1);
  
  if (existing[0]) return existing[0];
  
  // Create personal workspace
  const workspaceId = await createWorkspace({
    name: `${userName || 'My'} Workspace`,
    ownerId: userId,
    isPersonal: true,
  });
  
  await addWorkspaceMember({ workspaceId, userId, role: 'owner' });
  
  const workspace = await getWorkspaceById(workspaceId);
  return workspace!;
}

// ============================================================================
// PROVIDER OPERATIONS
// ============================================================================

export async function createProvider(data: InsertProvider): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(providers).values(data);
  return result[0].insertId;
}

export async function getProviderById(id: number): Promise<Provider | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
  return result[0];
}

export async function getProvidersForWorkspace(workspaceId: number): Promise<Provider[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(providers)
    .where(eq(providers.workspaceId, workspaceId))
    .orderBy(desc(providers.priority));
}

export async function updateProvider(id: number, data: Partial<InsertProvider>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(providers).set(data).where(eq(providers.id, id));
}

export async function deleteProvider(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(providers).where(eq(providers.id, id));
}

// ============================================================================
// MODEL OPERATIONS
// ============================================================================

export async function createModel(data: InsertModel): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(models).values(data);
  return result[0].insertId;
}

export async function getModelById(id: number): Promise<Model | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(models).where(eq(models.id, id)).limit(1);
  return result[0];
}

export async function getModelsForProvider(providerId: number): Promise<Model[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(models).where(eq(models.providerId, providerId));
}

export async function getModelsForWorkspace(workspaceId: number): Promise<(Model & { providerName: string; providerType: string })[]> {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db
    .select({
      id: models.id,
      providerId: models.providerId,
      modelId: models.modelId,
      displayName: models.displayName,
      description: models.description,
      contextWindow: models.contextWindow,
      maxOutputTokens: models.maxOutputTokens,
      inputPricePerMillion: models.inputPricePerMillion,
      outputPricePerMillion: models.outputPricePerMillion,
      capabilities: models.capabilities,
      isEnabled: models.isEnabled,
      createdAt: models.createdAt,
      providerName: providers.name,
      providerType: providers.type,
    })
    .from(models)
    .innerJoin(providers, eq(models.providerId, providers.id))
    .where(and(eq(providers.workspaceId, workspaceId), eq(models.isEnabled, true)));
  
  return result;
}

// ============================================================================
// APP OPERATIONS
// ============================================================================

export async function createApp(data: InsertApp): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(apps).values(data);
  return result[0].insertId;
}

export async function getAppById(id: number): Promise<App | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(apps).where(eq(apps.id, id)).limit(1);
  return result[0];
}

export async function getAppsForWorkspace(workspaceId: number): Promise<App[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(apps)
    .where(eq(apps.workspaceId, workspaceId))
    .orderBy(desc(apps.updatedAt));
}

export async function getPublicApps(): Promise<App[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(apps)
    .where(and(eq(apps.isPublic, true), eq(apps.isPublished, true)))
    .orderBy(desc(apps.runCount));
}

export async function updateApp(id: number, data: Partial<InsertApp>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(apps).set(data).where(eq(apps.id, id));
}

export async function deleteApp(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(apps).where(eq(apps.id, id));
}

export async function incrementAppRunCount(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(apps).set({ runCount: sql`${apps.runCount} + 1` }).where(eq(apps.id, id));
}

// ============================================================================
// APP TEMPLATE OPERATIONS
// ============================================================================

export async function getAppTemplates(): Promise<AppTemplate[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(appTemplates).where(eq(appTemplates.isActive, true));
}

export async function getAppTemplateById(id: number): Promise<AppTemplate | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(appTemplates).where(eq(appTemplates.id, id)).limit(1);
  return result[0];
}

export async function createAppTemplate(data: InsertAppTemplate): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(appTemplates).values(data);
  return result[0].insertId;
}

// ============================================================================
// WORKFLOW OPERATIONS
// ============================================================================

export async function createWorkflow(data: InsertWorkflow): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(workflows).values(data);
  return result[0].insertId;
}

export async function getWorkflowById(id: number): Promise<Workflow | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(workflows).where(eq(workflows.id, id)).limit(1);
  return result[0];
}

export async function getWorkflowsForWorkspace(workspaceId: number): Promise<Workflow[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(workflows)
    .where(eq(workflows.workspaceId, workspaceId))
    .orderBy(desc(workflows.updatedAt));
}

export async function updateWorkflow(id: number, data: Partial<InsertWorkflow>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(workflows).set(data).where(eq(workflows.id, id));
}

export async function deleteWorkflow(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(workflows).where(eq(workflows.id, id));
}

// ============================================================================
// APP RUN OPERATIONS
// ============================================================================

export async function createAppRun(data: InsertAppRun): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(appRuns).values(data);
  return result[0].insertId;
}

export async function getAppRunById(id: number): Promise<AppRun | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(appRuns).where(eq(appRuns.id, id)).limit(1);
  return result[0];
}

export async function updateAppRun(id: number, data: Partial<InsertAppRun>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(appRuns).set(data).where(eq(appRuns.id, id));
}

export async function getAppRunsForWorkspace(workspaceId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(appRuns)
    .where(eq(appRuns.workspaceId, workspaceId))
    .orderBy(desc(appRuns.createdAt))
    .limit(limit);
}

// ============================================================================
// WORKFLOW RUN OPERATIONS
// ============================================================================

export async function createWorkflowRun(data: InsertWorkflowRun): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(workflowRuns).values(data);
  return result[0].insertId;
}

export async function getWorkflowRunById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(workflowRuns).where(eq(workflowRuns.id, id)).limit(1);
  return result[0];
}

export async function updateWorkflowRun(id: number, data: Partial<InsertWorkflowRun>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(workflowRuns).set(data).where(eq(workflowRuns.id, id));
}

export async function createWorkflowStepRun(data: InsertWorkflowStepRun): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(workflowStepRuns).values(data);
  return result[0].insertId;
}

export async function updateWorkflowStepRun(id: number, data: Partial<InsertWorkflowStepRun>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(workflowStepRuns).set(data).where(eq(workflowStepRuns.id, id));
}

// ============================================================================
// TELEMETRY OPERATIONS
// ============================================================================

export async function createTelemetryEvent(data: InsertTelemetryEvent): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(telemetryEvents).values(data);
  return result[0].insertId;
}

export async function getTelemetryEvents(workspaceId: number | null, limit = 100) {
  const db = await getDb();
  if (!db) return [];
  const query = workspaceId 
    ? db.select().from(telemetryEvents).where(eq(telemetryEvents.workspaceId, workspaceId))
    : db.select().from(telemetryEvents);
  return query.orderBy(desc(telemetryEvents.createdAt)).limit(limit);
}

export async function createTelemetryPattern(data: InsertTelemetryPattern): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(telemetryPatterns).values(data);
  return result[0].insertId;
}

export async function upsertSelfImageNode(data: InsertSelfImageNode): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(selfImageNodes).values(data).onDuplicateKeyUpdate({
    set: { attributes: data.attributes, healthScore: data.healthScore }
  });
}

export async function getSelfImageNodes(workspaceId: number | null) {
  const db = await getDb();
  if (!db) return [];
  const query = workspaceId
    ? db.select().from(selfImageNodes).where(eq(selfImageNodes.workspaceId, workspaceId))
    : db.select().from(selfImageNodes);
  return query;
}

export async function createOptimizationAdvice(data: InsertOptimizationAdvice): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(optimizationAdvice).values(data);
  return result[0].insertId;
}

export async function getOptimizationAdvice(workspaceId: number | null, status?: string) {
  const db = await getDb();
  if (!db) return [];
  let conditions = workspaceId ? [eq(optimizationAdvice.workspaceId, workspaceId)] : [];
  if (status) conditions.push(eq(optimizationAdvice.status, status as "pending" | "accepted" | "rejected" | "implemented"));
  return db.select().from(optimizationAdvice)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(optimizationAdvice.createdAt));
}

// ============================================================================
// EXPERIMENT OPERATIONS
// ============================================================================

export async function createExperiment(data: InsertExperiment): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(experiments).values(data);
  return result[0].insertId;
}

export async function getExperimentById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(experiments).where(eq(experiments.id, id)).limit(1);
  return result[0];
}

export async function getExperiments(workspaceId: number | null) {
  const db = await getDb();
  if (!db) return [];
  const query = workspaceId
    ? db.select().from(experiments).where(eq(experiments.workspaceId, workspaceId))
    : db.select().from(experiments);
  return query.orderBy(desc(experiments.createdAt));
}

export async function updateExperiment(id: number, data: Partial<InsertExperiment>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(experiments).set(data).where(eq(experiments.id, id));
}

export async function createExperimentResult(data: InsertExperimentResult): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(experimentResults).values(data);
  return result[0].insertId;
}

// ============================================================================
// ACTIVITY LOG OPERATIONS
// ============================================================================

export async function createActivityLog(data: InsertActivityLog): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(activityLogs).values(data);
}

export async function getActivityLogs(workspaceId: number, limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(activityLogs)
    .where(eq(activityLogs.workspaceId, workspaceId))
    .orderBy(desc(activityLogs.createdAt))
    .limit(limit);
}

// ============================================================================
// ANALYTICS HELPERS
// ============================================================================

export async function getWorkspaceStats(workspaceId: number) {
  const db = await getDb();
  if (!db) return null;
  
  const [appCount] = await db.select({ count: sql<number>`count(*)` }).from(apps).where(eq(apps.workspaceId, workspaceId));
  const [workflowCount] = await db.select({ count: sql<number>`count(*)` }).from(workflows).where(eq(workflows.workspaceId, workspaceId));
  const [providerCount] = await db.select({ count: sql<number>`count(*)` }).from(providers).where(eq(providers.workspaceId, workspaceId));
  const [runStats] = await db.select({
    totalRuns: sql<number>`count(*)`,
    totalCost: sql<string>`COALESCE(SUM(costUsd), 0)`,
    totalTokens: sql<number>`COALESCE(SUM(tokensUsed), 0)`,
  }).from(appRuns).where(eq(appRuns.workspaceId, workspaceId));
  
  return {
    apps: appCount?.count ?? 0,
    workflows: workflowCount?.count ?? 0,
    providers: providerCount?.count ?? 0,
    totalRuns: runStats?.totalRuns ?? 0,
    totalCost: parseFloat(runStats?.totalCost ?? '0'),
    totalTokens: runStats?.totalTokens ?? 0,
  };
}
