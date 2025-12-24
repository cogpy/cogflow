import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import * as db from "./db";
import { executeApp } from "./ai/executor";
import { chatWithBuiltInProvider, UnifiedAIClient } from "./ai/providers";
import { nanoid } from "nanoid";

// ============================================================================
// WORKSPACE ROUTER
// ============================================================================

const workspaceRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db.getWorkspacesForUser(ctx.user.id);
  }),
  
  getPersonal: protectedProcedure.query(async ({ ctx }) => {
    return db.getOrCreatePersonalWorkspace(ctx.user.id, ctx.user.name || undefined);
  }),
  
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.id);
      if (!role) throw new TRPCError({ code: "FORBIDDEN", message: "Not a member of this workspace" });
      return db.getWorkspaceById(input.id);
    }),
  
  create: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(255), description: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const workspaceId = await db.createWorkspace({
        name: input.name,
        description: input.description,
        ownerId: ctx.user.id,
        isPersonal: false,
      });
      await db.addWorkspaceMember({ workspaceId, userId: ctx.user.id, role: "owner" });
      await db.createActivityLog({
        workspaceId,
        userId: ctx.user.id,
        action: "workspace.create",
        resourceType: "workspace",
        resourceId: workspaceId,
      });
      return db.getWorkspaceById(workspaceId);
    }),
  
  getStats: protectedProcedure
    .input(z.object({ workspaceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getWorkspaceStats(input.workspaceId);
    }),
  
  getMembers: protectedProcedure
    .input(z.object({ workspaceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getWorkspaceMembers(input.workspaceId);
    }),
  
  getActivity: protectedProcedure
    .input(z.object({ workspaceId: z.number(), limit: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getActivityLogs(input.workspaceId, input.limit);
    }),
});

// ============================================================================
// PROVIDER ROUTER
// ============================================================================

const providerRouter = router({
  list: protectedProcedure
    .input(z.object({ workspaceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getProvidersForWorkspace(input.workspaceId);
    }),
  
  create: protectedProcedure
    .input(z.object({
      workspaceId: z.number(),
      name: z.string().min(1).max(255),
      type: z.enum(["openai", "anthropic", "openrouter", "ollama", "custom"]),
      baseUrl: z.string().optional(),
      apiKey: z.string().optional(),
      priority: z.number().optional(),
      config: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role || !["owner", "admin"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      }
      
      const providerId = await db.createProvider({
        workspaceId: input.workspaceId,
        name: input.name,
        type: input.type,
        baseUrl: input.baseUrl,
        apiKeyEncrypted: input.apiKey, // TODO: Encrypt
        priority: input.priority || 0,
        config: input.config,
      });
      
      await db.createActivityLog({
        workspaceId: input.workspaceId,
        userId: ctx.user.id,
        action: "provider.create",
        resourceType: "provider",
        resourceId: providerId,
      });
      
      return db.getProviderById(providerId);
    }),
  
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      baseUrl: z.string().optional(),
      apiKey: z.string().optional(),
      isEnabled: z.boolean().optional(),
      priority: z.number().optional(),
      config: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const provider = await db.getProviderById(input.id);
      if (!provider) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, provider.workspaceId);
      if (!role || !["owner", "admin"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      await db.updateProvider(input.id, {
        name: input.name,
        baseUrl: input.baseUrl,
        apiKeyEncrypted: input.apiKey,
        isEnabled: input.isEnabled,
        priority: input.priority,
        config: input.config,
      });
      
      return db.getProviderById(input.id);
    }),
  
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const provider = await db.getProviderById(input.id);
      if (!provider) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, provider.workspaceId);
      if (!role || !["owner", "admin"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      await db.deleteProvider(input.id);
      return { success: true };
    }),
});

// ============================================================================
// MODEL ROUTER
// ============================================================================

const modelRouter = router({
  list: protectedProcedure
    .input(z.object({ workspaceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getModelsForWorkspace(input.workspaceId);
    }),
  
  listForProvider: protectedProcedure
    .input(z.object({ providerId: z.number() }))
    .query(async ({ ctx, input }) => {
      const provider = await db.getProviderById(input.providerId);
      if (!provider) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, provider.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      
      return db.getModelsForProvider(input.providerId);
    }),
  
  create: protectedProcedure
    .input(z.object({
      providerId: z.number(),
      modelId: z.string().min(1),
      displayName: z.string().min(1),
      description: z.string().optional(),
      contextWindow: z.number().optional(),
      maxOutputTokens: z.number().optional(),
      inputPricePerMillion: z.string().optional(),
      outputPricePerMillion: z.string().optional(),
      capabilities: z.array(z.string()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const provider = await db.getProviderById(input.providerId);
      if (!provider) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, provider.workspaceId);
      if (!role || !["owner", "admin"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      const modelId = await db.createModel({
        providerId: input.providerId,
        modelId: input.modelId,
        displayName: input.displayName,
        description: input.description,
        contextWindow: input.contextWindow,
        maxOutputTokens: input.maxOutputTokens,
        inputPricePerMillion: input.inputPricePerMillion,
        outputPricePerMillion: input.outputPricePerMillion,
        capabilities: input.capabilities,
      });
      
      return db.getModelById(modelId);
    }),
});

// ============================================================================
// APPS ROUTER
// ============================================================================

const appsRouter = router({
  list: protectedProcedure
    .input(z.object({ workspaceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getAppsForWorkspace(input.workspaceId);
    }),
  
  listPublic: publicProcedure.query(async () => {
    return db.getPublicApps();
  }),
  
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const app = await db.getAppById(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND" });
      
      // Allow access if public or user is workspace member
      if (!app.isPublic) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, app.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      return app;
    }),
  
  create: protectedProcedure
    .input(z.object({
      workspaceId: z.number(),
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      icon: z.string().optional(),
      category: z.string().optional(),
      systemPrompt: z.string().optional(),
      modelId: z.number().optional(),
      inputSchema: z.record(z.string(), z.unknown()).optional(),
      outputSchema: z.record(z.string(), z.unknown()).optional(),
      config: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role || !["owner", "admin", "editor"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + nanoid(6);
      
      const appId = await db.createApp({
        workspaceId: input.workspaceId,
        creatorId: ctx.user.id,
        name: input.name,
        slug,
        description: input.description,
        icon: input.icon,
        category: input.category,
        systemPrompt: input.systemPrompt,
        modelId: input.modelId,
        inputSchema: input.inputSchema,
        outputSchema: input.outputSchema,
        config: input.config,
      });
      
      await db.createActivityLog({
        workspaceId: input.workspaceId,
        userId: ctx.user.id,
        action: "app.create",
        resourceType: "app",
        resourceId: appId,
      });
      
      return db.getAppById(appId);
    }),
  
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      description: z.string().optional(),
      icon: z.string().optional(),
      category: z.string().optional(),
      systemPrompt: z.string().optional(),
      modelId: z.number().optional(),
      inputSchema: z.record(z.string(), z.unknown()).optional(),
      outputSchema: z.record(z.string(), z.unknown()).optional(),
      config: z.record(z.string(), z.unknown()).optional(),
      isPublished: z.boolean().optional(),
      isPublic: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const app = await db.getAppById(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, app.workspaceId);
      if (!role || !["owner", "admin", "editor"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      await db.updateApp(input.id, {
        name: input.name,
        description: input.description,
        icon: input.icon,
        category: input.category,
        systemPrompt: input.systemPrompt,
        modelId: input.modelId,
        inputSchema: input.inputSchema,
        outputSchema: input.outputSchema,
        config: input.config,
        isPublished: input.isPublished,
        isPublic: input.isPublic,
      });
      
      return db.getAppById(input.id);
    }),
  
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const app = await db.getAppById(input.id);
      if (!app) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, app.workspaceId);
      if (!role || !["owner", "admin"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      await db.deleteApp(input.id);
      return { success: true };
    }),
  
  run: protectedProcedure
    .input(z.object({
      appId: z.number(),
      input: z.record(z.string(), z.unknown()),
    }))
    .mutation(async ({ ctx, input }) => {
      const app = await db.getAppById(input.appId);
      if (!app) throw new TRPCError({ code: "NOT_FOUND" });
      
      // Check access
      if (!app.isPublic) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, app.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      // Get model if specified
      const model = app.modelId ? await db.getModelById(app.modelId) : undefined;
      
      const result = await executeApp({
        app,
        input: input.input,
        userId: ctx.user.id,
        workspaceId: app.workspaceId,
        model,
      });
      
      return result;
    }),
  
  getRuns: protectedProcedure
    .input(z.object({ workspaceId: z.number(), limit: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getAppRunsForWorkspace(input.workspaceId, input.limit);
    }),
});

// ============================================================================
// TEMPLATE ROUTER
// ============================================================================

const templateRouter = router({
  list: publicProcedure.query(async () => {
    return db.getAppTemplates();
  }),
  
  get: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return db.getAppTemplateById(input.id);
    }),
  
  createFromTemplate: protectedProcedure
    .input(z.object({
      templateId: z.number(),
      workspaceId: z.number(),
      name: z.string().min(1).max(255),
    }))
    .mutation(async ({ ctx, input }) => {
      const template = await db.getAppTemplateById(input.templateId);
      if (!template) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role || !["owner", "admin", "editor"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + nanoid(6);
      
      const appId = await db.createApp({
        workspaceId: input.workspaceId,
        creatorId: ctx.user.id,
        name: input.name,
        slug,
        description: template.description,
        icon: template.icon,
        category: template.category,
        systemPrompt: template.systemPrompt,
        inputSchema: template.inputSchema,
        outputSchema: template.outputSchema,
        config: template.config,
      });
      
      return db.getAppById(appId);
    }),
});

// ============================================================================
// WORKFLOW ROUTER
// ============================================================================

const workflowRouter = router({
  list: protectedProcedure
    .input(z.object({ workspaceId: z.number() }))
    .query(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      return db.getWorkflowsForWorkspace(input.workspaceId);
    }),
  
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const workflow = await db.getWorkflowById(input.id);
      if (!workflow) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, workflow.workspaceId);
      if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      
      return workflow;
    }),
  
  create: protectedProcedure
    .input(z.object({
      workspaceId: z.number(),
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      icon: z.string().optional(),
      nodes: z.array(z.object({
        id: z.string(),
        type: z.enum(["start", "end", "ai", "condition", "loop", "transform", "http", "code"]),
        position: z.object({ x: z.number(), y: z.number() }),
        data: z.record(z.string(), z.unknown()),
      })).optional(),
      edges: z.array(z.object({
        id: z.string(),
        source: z.string(),
        target: z.string(),
        sourceHandle: z.string().optional(),
        targetHandle: z.string().optional(),
        condition: z.string().optional(),
      })).optional(),
      variables: z.array(z.object({
        name: z.string(),
        type: z.enum(["string", "number", "boolean", "object", "array"]),
        defaultValue: z.unknown().optional(),
      })).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
      if (!role || !["owner", "admin", "editor"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      const workflowId = await db.createWorkflow({
        workspaceId: input.workspaceId,
        creatorId: ctx.user.id,
        name: input.name,
        description: input.description,
        icon: input.icon,
        nodes: input.nodes,
        edges: input.edges,
        variables: input.variables,
      });
      
      await db.createActivityLog({
        workspaceId: input.workspaceId,
        userId: ctx.user.id,
        action: "workflow.create",
        resourceType: "workflow",
        resourceId: workflowId,
      });
      
      return db.getWorkflowById(workflowId);
    }),
  
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      description: z.string().optional(),
      icon: z.string().optional(),
      nodes: z.array(z.object({
        id: z.string(),
        type: z.enum(["start", "end", "ai", "condition", "loop", "transform", "http", "code"]),
        position: z.object({ x: z.number(), y: z.number() }),
        data: z.record(z.string(), z.unknown()),
      })).optional(),
      edges: z.array(z.object({
        id: z.string(),
        source: z.string(),
        target: z.string(),
        sourceHandle: z.string().optional(),
        targetHandle: z.string().optional(),
        condition: z.string().optional(),
      })).optional(),
      variables: z.array(z.object({
        name: z.string(),
        type: z.enum(["string", "number", "boolean", "object", "array"]),
        defaultValue: z.unknown().optional(),
      })).optional(),
      isPublished: z.boolean().optional(),
      isPublic: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const workflow = await db.getWorkflowById(input.id);
      if (!workflow) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, workflow.workspaceId);
      if (!role || !["owner", "admin", "editor"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      await db.updateWorkflow(input.id, {
        name: input.name,
        description: input.description,
        icon: input.icon,
        nodes: input.nodes,
        edges: input.edges,
        variables: input.variables,
        isPublished: input.isPublished,
        isPublic: input.isPublic,
      });
      
      return db.getWorkflowById(input.id);
    }),
  
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const workflow = await db.getWorkflowById(input.id);
      if (!workflow) throw new TRPCError({ code: "NOT_FOUND" });
      
      const role = await db.getUserWorkspaceRole(ctx.user.id, workflow.workspaceId);
      if (!role || !["owner", "admin"].includes(role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      await db.deleteWorkflow(input.id);
      return { success: true };
    }),
});

// ============================================================================
// TELEMETRY ROUTER (AUTOGNOSIS)
// ============================================================================

const telemetryRouter = router({
  getEvents: protectedProcedure
    .input(z.object({ workspaceId: z.number().optional(), limit: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      return db.getTelemetryEvents(input.workspaceId || null, input.limit);
    }),
  
  getPatterns: protectedProcedure
    .input(z.object({ workspaceId: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      // TODO: Implement pattern detection
      return [];
    }),
  
  getSelfImage: protectedProcedure
    .input(z.object({ workspaceId: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      return db.getSelfImageNodes(input.workspaceId || null);
    }),
  
  getAdvice: protectedProcedure
    .input(z.object({ workspaceId: z.number().optional(), status: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      return db.getOptimizationAdvice(input.workspaceId || null, input.status);
    }),
});

// ============================================================================
// EXPERIMENT ROUTER (K5-Evo)
// ============================================================================

const experimentRouter = router({
  list: protectedProcedure
    .input(z.object({ workspaceId: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      return db.getExperiments(input.workspaceId || null);
    }),
  
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const experiment = await db.getExperimentById(input.id);
      if (!experiment) throw new TRPCError({ code: "NOT_FOUND" });
      
      if (experiment.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, experiment.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      return experiment;
    }),
  
  create: protectedProcedure
    .input(z.object({
      workspaceId: z.number().optional(),
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      targetKernel: z.string().optional(),
      hypothesis: z.string().optional(),
      variants: z.array(z.object({
        id: z.string(),
        name: z.string(),
        description: z.string().optional(),
        config: z.record(z.string(), z.unknown()),
        isControl: z.boolean(),
      })).optional(),
      metrics: z.array(z.string()).optional(),
      trafficAllocation: z.record(z.string(), z.number()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role || !["owner", "admin"].includes(role)) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
      }
      
      const experimentId = await db.createExperiment({
        workspaceId: input.workspaceId,
        name: input.name,
        description: input.description,
        targetKernel: input.targetKernel,
        hypothesis: input.hypothesis,
        variants: input.variants,
        metrics: input.metrics,
        trafficAllocation: input.trafficAllocation,
      });
      
      return db.getExperimentById(experimentId);
    }),
  
  start: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const experiment = await db.getExperimentById(input.id);
      if (!experiment) throw new TRPCError({ code: "NOT_FOUND" });
      
      if (experiment.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, experiment.workspaceId);
        if (!role || !["owner", "admin"].includes(role)) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
      }
      
      await db.updateExperiment(input.id, {
        status: "running",
        startedAt: new Date(),
      });
      
      return db.getExperimentById(input.id);
    }),
  
  stop: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const experiment = await db.getExperimentById(input.id);
      if (!experiment) throw new TRPCError({ code: "NOT_FOUND" });
      
      if (experiment.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, experiment.workspaceId);
        if (!role || !["owner", "admin"].includes(role)) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
      }
      
      await db.updateExperiment(input.id, {
        status: "completed",
        completedAt: new Date(),
      });
      
      return db.getExperimentById(input.id);
    }),
});

// ============================================================================
// CHAT ROUTER (Quick AI access)
// ============================================================================

const chatRouter = router({
  complete: protectedProcedure
    .input(z.object({
      messages: z.array(z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string(),
      })),
      workspaceId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.workspaceId) {
        const role = await db.getUserWorkspaceRole(ctx.user.id, input.workspaceId);
        if (!role) throw new TRPCError({ code: "FORBIDDEN" });
      }
      
      const result = await chatWithBuiltInProvider({
        messages: input.messages,
      });
      
      return {
        content: result.content,
        usage: result.usage,
        model: result.model,
      };
    }),
});

// ============================================================================
// MAIN ROUTER
// ============================================================================

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  workspace: workspaceRouter,
  provider: providerRouter,
  model: modelRouter,
  app: appsRouter,
  template: templateRouter,
  workflow: workflowRouter,
  telemetry: telemetryRouter,
  experiment: experimentRouter,
  chat: chatRouter,
});

export type AppRouter = typeof appRouter;
