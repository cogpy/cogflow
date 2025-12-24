/**
 * CogFlow App Execution Engine
 * 
 * Handles the execution of custom AI apps with:
 * - Input validation against schema
 * - Output parsing and validation
 * - Cost tracking and telemetry
 * - Error handling and retries
 */

import { App, Model, Provider } from "../../drizzle/schema";
import { 
  ChatCompletionOptions, 
  ChatCompletionResult, 
  ChatMessage,
  chatWithBuiltInProvider,
  UnifiedAIClient,
  chatWithTelemetry
} from "./providers";
import { 
  createAppRun, 
  updateAppRun, 
  incrementAppRunCount,
  getProviderById,
  createTelemetryEvent 
} from "../db";

// ============================================================================
// TYPES
// ============================================================================

export interface AppExecutionInput {
  app: App;
  input: Record<string, unknown>;
  userId: number;
  workspaceId: number;
  model?: Model;
  provider?: Provider;
  aiClient?: UnifiedAIClient;
}

export interface AppExecutionResult {
  runId: number;
  status: "completed" | "failed";
  output?: Record<string, unknown>;
  rawOutput?: string;
  error?: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  costUsd: number;
  durationMs: number;
}

interface SchemaField {
  type: string;
  description?: string;
  required?: boolean;
  default?: unknown;
  enum?: unknown[];
}

// ============================================================================
// SCHEMA VALIDATION
// ============================================================================

function validateInput(input: Record<string, unknown>, schema: Record<string, unknown> | null | undefined): { valid: boolean; errors: string[] } {
  if (!schema || !schema.properties) {
    return { valid: true, errors: [] };
  }
  
  const errors: string[] = [];
  const properties = schema.properties as Record<string, SchemaField>;
  const required = (schema.required as string[]) || [];
  
  // Check required fields
  for (const field of required) {
    if (input[field] === undefined || input[field] === null) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  
  // Type validation
  for (const [field, fieldSchema] of Object.entries(properties)) {
    const value = input[field];
    if (value === undefined) continue;
    
    const expectedType = fieldSchema.type;
    const actualType = Array.isArray(value) ? "array" : typeof value;
    
    if (expectedType === "integer" && (typeof value !== "number" || !Number.isInteger(value))) {
      errors.push(`Field ${field} must be an integer`);
    } else if (expectedType === "number" && typeof value !== "number") {
      errors.push(`Field ${field} must be a number`);
    } else if (expectedType === "string" && typeof value !== "string") {
      errors.push(`Field ${field} must be a string`);
    } else if (expectedType === "boolean" && typeof value !== "boolean") {
      errors.push(`Field ${field} must be a boolean`);
    } else if (expectedType === "array" && !Array.isArray(value)) {
      errors.push(`Field ${field} must be an array`);
    } else if (expectedType === "object" && (typeof value !== "object" || Array.isArray(value))) {
      errors.push(`Field ${field} must be an object`);
    }
    
    // Enum validation
    if (fieldSchema.enum && !fieldSchema.enum.includes(value)) {
      errors.push(`Field ${field} must be one of: ${fieldSchema.enum.join(", ")}`);
    }
  }
  
  return { valid: errors.length === 0, errors };
}

function applyDefaults(input: Record<string, unknown>, schema: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!schema || !schema.properties) return input;
  
  const result = { ...input };
  const properties = schema.properties as Record<string, SchemaField>;
  
  for (const [field, fieldSchema] of Object.entries(properties)) {
    if (result[field] === undefined && fieldSchema.default !== undefined) {
      result[field] = fieldSchema.default;
    }
  }
  
  return result;
}

// ============================================================================
// PROMPT BUILDING
// ============================================================================

function buildSystemPrompt(app: App, input: Record<string, unknown>): string {
  let prompt = app.systemPrompt || "You are a helpful AI assistant.";
  
  // Replace template variables in the system prompt
  for (const [key, value] of Object.entries(input)) {
    const placeholder = `{{${key}}}`;
    prompt = prompt.replace(new RegExp(placeholder, "g"), String(value));
  }
  
  // Add output schema instructions if defined
  if (app.outputSchema && Object.keys(app.outputSchema).length > 0) {
    prompt += "\n\nYou must respond with a valid JSON object matching this schema:\n";
    prompt += JSON.stringify(app.outputSchema, null, 2);
  }
  
  return prompt;
}

function buildUserMessage(input: Record<string, unknown>, inputSchema: Record<string, unknown> | null | undefined): string {
  // If there's a single "prompt" or "message" field, use it directly
  if (input.prompt && typeof input.prompt === "string") {
    return input.prompt;
  }
  if (input.message && typeof input.message === "string") {
    return input.message;
  }
  if (input.query && typeof input.query === "string") {
    return input.query;
  }
  if (input.text && typeof input.text === "string") {
    return input.text;
  }
  
  // Otherwise, format all inputs
  const lines: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null) {
      lines.push(`${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`);
    }
  }
  return lines.join("\n");
}

// ============================================================================
// OUTPUT PARSING
// ============================================================================

function parseOutput(rawOutput: string, outputSchema: Record<string, unknown> | null | undefined): Record<string, unknown> {
  // Try to parse as JSON first
  try {
    // Handle markdown code blocks
    let jsonStr = rawOutput;
    const jsonMatch = rawOutput.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    
    const parsed = JSON.parse(jsonStr);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed;
    }
  } catch {
    // Not valid JSON
  }
  
  // If no schema, return raw output wrapped
  if (!outputSchema || !outputSchema.properties) {
    return { result: rawOutput };
  }
  
  // Try to extract structured data from text
  const result: Record<string, unknown> = {};
  const properties = outputSchema.properties as Record<string, SchemaField>;
  
  for (const [field, fieldSchema] of Object.entries(properties)) {
    // Look for patterns like "field: value" or "field = value"
    const patterns = [
      new RegExp(`${field}\\s*[:=]\\s*(.+?)(?:\\n|$)`, "i"),
      new RegExp(`"${field}"\\s*[:=]\\s*(.+?)(?:\\n|$)`, "i"),
    ];
    
    for (const pattern of patterns) {
      const match = rawOutput.match(pattern);
      if (match) {
        let value: unknown = match[1].trim();
        
        // Type coercion
        if (fieldSchema.type === "number" || fieldSchema.type === "integer") {
          value = parseFloat(value as string);
        } else if (fieldSchema.type === "boolean") {
          value = (value as string).toLowerCase() === "true";
        }
        
        result[field] = value;
        break;
      }
    }
  }
  
  // If we couldn't extract anything, return raw output
  if (Object.keys(result).length === 0) {
    return { result: rawOutput };
  }
  
  return result;
}

// ============================================================================
// EXECUTION ENGINE
// ============================================================================

export async function executeApp(params: AppExecutionInput): Promise<AppExecutionResult> {
  const { app, input, userId, workspaceId, model, provider, aiClient } = params;
  const startTime = Date.now();
  
  // Create run record
  const runId = await createAppRun({
    appId: app.id,
    userId,
    workspaceId,
    status: "running",
    input,
    startedAt: new Date(),
  });
  
  try {
    // Validate and apply defaults to input
    const processedInput = applyDefaults(input, app.inputSchema);
    const validation = validateInput(processedInput, app.inputSchema);
    
    if (!validation.valid) {
      throw new Error(`Input validation failed: ${validation.errors.join("; ")}`);
    }
    
    // Build messages
    const systemPrompt = buildSystemPrompt(app, processedInput);
    const userMessage = buildUserMessage(processedInput, app.inputSchema);
    
    const messages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ];
    
    // Build completion options
    const completionOptions: ChatCompletionOptions = {
      messages,
      model: model?.modelId,
    };
    
    // Add JSON response format if output schema is defined
    if (app.outputSchema && Object.keys(app.outputSchema).length > 0) {
      completionOptions.responseFormat = {
        type: "json_schema",
        json_schema: {
          name: `${app.slug}_output`,
          strict: true,
          schema: app.outputSchema,
        },
      };
    }
    
    // Execute
    let result: ChatCompletionResult;
    if (aiClient) {
      result = await chatWithTelemetry(aiClient, completionOptions, workspaceId);
    } else {
      result = await chatWithBuiltInProvider(completionOptions);
    }
    
    // Parse output
    const output = parseOutput(result.content, app.outputSchema);
    const durationMs = Date.now() - startTime;
    
    // Update run record
    await updateAppRun(runId, {
      status: "completed",
      output,
      tokensUsed: result.usage.totalTokens,
      costUsd: String(result.costUsd || 0),
      durationMs,
      modelId: model?.id,
      completedAt: new Date(),
    });
    
    // Increment app run count
    await incrementAppRunCount(app.id);
    
    // Record telemetry
    await createTelemetryEvent({
      workspaceId,
      kernelId: "K2-AppExecutor",
      eventType: "app_execution",
      payload: {
        appId: app.id,
        appName: app.name,
        success: true,
        tokensUsed: result.usage.totalTokens,
        costUsd: result.costUsd,
      },
      durationMs,
    });
    
    return {
      runId,
      status: "completed",
      output,
      rawOutput: result.content,
      usage: result.usage,
      costUsd: result.costUsd || 0,
      durationMs,
    };
    
  } catch (error) {
    const durationMs = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Update run record with error
    await updateAppRun(runId, {
      status: "failed",
      error: errorMessage,
      durationMs,
      completedAt: new Date(),
    });
    
    // Record failure telemetry
    await createTelemetryEvent({
      workspaceId,
      kernelId: "K2-AppExecutor",
      eventType: "app_execution_error",
      payload: {
        appId: app.id,
        appName: app.name,
        error: errorMessage,
        success: false,
      },
      durationMs,
    });
    
    return {
      runId,
      status: "failed",
      error: errorMessage,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      costUsd: 0,
      durationMs,
    };
  }
}

// ============================================================================
// STREAMING EXECUTION (for real-time output)
// ============================================================================

export async function* executeAppStream(params: AppExecutionInput): AsyncGenerator<{
  type: "token" | "complete" | "error";
  content?: string;
  result?: AppExecutionResult;
  error?: string;
}> {
  // For now, wrap the non-streaming execution
  // TODO: Implement true streaming when providers support it
  try {
    const result = await executeApp(params);
    
    if (result.status === "completed" && result.rawOutput) {
      // Simulate streaming by yielding chunks
      const words = result.rawOutput.split(" ");
      for (const word of words) {
        yield { type: "token", content: word + " " };
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
    
    yield { type: "complete", result };
  } catch (error) {
    yield { type: "error", error: error instanceof Error ? error.message : String(error) };
  }
}
