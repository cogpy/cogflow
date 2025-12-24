/**
 * CogFlow AI Provider Abstraction Layer
 * 
 * Provides a unified interface for multiple AI providers with:
 * - Automatic failover between providers
 * - Cost tracking and optimization
 * - Rate limiting and quota management
 * - Response caching (optional)
 */

import { Provider, Model } from "../../drizzle/schema";
import { invokeLLM } from "../_core/llm";
import { createTelemetryEvent } from "../db";

// ============================================================================
// TYPES
// ============================================================================

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | MessageContent[];
}

export interface MessageContent {
  type: "text" | "image_url" | "file_url";
  text?: string;
  image_url?: { url: string; detail?: "auto" | "low" | "high" };
  file_url?: { url: string; mime_type?: string };
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
  responseFormat?: {
    type: "text" | "json_object" | "json_schema";
    json_schema?: {
      name: string;
      strict?: boolean;
      schema: Record<string, unknown>;
    };
  };
  tools?: Tool[];
  toolChoice?: "none" | "auto" | "required" | { type: "function"; function: { name: string } };
  stream?: boolean;
}

export interface Tool {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
}

export interface ChatCompletionResult {
  id: string;
  content: string;
  finishReason: "stop" | "length" | "tool_calls" | "content_filter";
  toolCalls?: ToolCall[];
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
  provider: string;
  costUsd?: number;
  durationMs: number;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface ProviderConfig {
  type: Provider["type"];
  apiKey?: string;
  baseUrl?: string;
  config?: Record<string, unknown>;
}

// ============================================================================
// PROVIDER IMPLEMENTATIONS
// ============================================================================

abstract class AIProvider {
  protected config: ProviderConfig;
  
  constructor(config: ProviderConfig) {
    this.config = config;
  }
  
  abstract chat(options: ChatCompletionOptions): Promise<ChatCompletionResult>;
  abstract listModels(): Promise<ModelInfo[]>;
  abstract get name(): string;
}

interface ModelInfo {
  id: string;
  name: string;
  contextWindow?: number;
  maxOutputTokens?: number;
  inputPricePerMillion?: number;
  outputPricePerMillion?: number;
  capabilities?: string[];
}

// OpenAI Provider
class OpenAIProvider extends AIProvider {
  get name() { return "openai"; }
  
  async chat(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const startTime = Date.now();
    
    const response = await fetch(`${this.config.baseUrl || "https://api.openai.com/v1"}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model || "gpt-4o",
        messages: options.messages,
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        top_p: options.topP,
        frequency_penalty: options.frequencyPenalty,
        presence_penalty: options.presencePenalty,
        stop: options.stop,
        response_format: options.responseFormat,
        tools: options.tools,
        tool_choice: options.toolChoice,
      }),
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }
    
    const data = await response.json();
    const choice = data.choices[0];
    const durationMs = Date.now() - startTime;
    
    return {
      id: data.id,
      content: choice.message.content || "",
      finishReason: choice.finish_reason,
      toolCalls: choice.message.tool_calls,
      usage: {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      },
      model: data.model,
      provider: this.name,
      costUsd: this.calculateCost(data.model, data.usage.prompt_tokens, data.usage.completion_tokens),
      durationMs,
    };
  }
  
  private calculateCost(model: string, inputTokens: number, outputTokens: number): number {
    const pricing: Record<string, { input: number; output: number }> = {
      "gpt-4o": { input: 2.5, output: 10 },
      "gpt-4o-mini": { input: 0.15, output: 0.6 },
      "gpt-4-turbo": { input: 10, output: 30 },
      "gpt-4": { input: 30, output: 60 },
      "gpt-3.5-turbo": { input: 0.5, output: 1.5 },
    };
    const prices = pricing[model] || pricing["gpt-4o"];
    return (inputTokens * prices.input + outputTokens * prices.output) / 1_000_000;
  }
  
  async listModels(): Promise<ModelInfo[]> {
    return [
      { id: "gpt-4o", name: "GPT-4o", contextWindow: 128000, maxOutputTokens: 16384, inputPricePerMillion: 2.5, outputPricePerMillion: 10, capabilities: ["chat", "vision", "function_calling"] },
      { id: "gpt-4o-mini", name: "GPT-4o Mini", contextWindow: 128000, maxOutputTokens: 16384, inputPricePerMillion: 0.15, outputPricePerMillion: 0.6, capabilities: ["chat", "vision", "function_calling"] },
      { id: "gpt-4-turbo", name: "GPT-4 Turbo", contextWindow: 128000, maxOutputTokens: 4096, inputPricePerMillion: 10, outputPricePerMillion: 30, capabilities: ["chat", "vision", "function_calling"] },
      { id: "gpt-3.5-turbo", name: "GPT-3.5 Turbo", contextWindow: 16385, maxOutputTokens: 4096, inputPricePerMillion: 0.5, outputPricePerMillion: 1.5, capabilities: ["chat", "function_calling"] },
    ];
  }
}

// Anthropic Provider
class AnthropicProvider extends AIProvider {
  get name() { return "anthropic"; }
  
  async chat(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const startTime = Date.now();
    
    // Extract system message
    const systemMessage = options.messages.find(m => m.role === "system");
    const otherMessages = options.messages.filter(m => m.role !== "system");
    
    const response = await fetch(`${this.config.baseUrl || "https://api.anthropic.com/v1"}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.config.apiKey!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: options.model || "claude-3-5-sonnet-20241022",
        max_tokens: options.maxTokens || 4096,
        system: typeof systemMessage?.content === "string" ? systemMessage.content : undefined,
        messages: otherMessages.map(m => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        })),
        temperature: options.temperature,
        top_p: options.topP,
        stop_sequences: options.stop,
        tools: options.tools?.map(t => ({
          name: t.function.name,
          description: t.function.description,
          input_schema: t.function.parameters,
        })),
      }),
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error: ${response.status} - ${error}`);
    }
    
    const data = await response.json();
    const durationMs = Date.now() - startTime;
    
    const textContent = data.content.find((c: { type: string }) => c.type === "text");
    const toolUseContent = data.content.filter((c: { type: string }) => c.type === "tool_use");
    
    return {
      id: data.id,
      content: textContent?.text || "",
      finishReason: data.stop_reason === "end_turn" ? "stop" : data.stop_reason,
      toolCalls: toolUseContent.length > 0 ? toolUseContent.map((t: { id: string; name: string; input: unknown }) => ({
        id: t.id,
        type: "function" as const,
        function: { name: t.name, arguments: JSON.stringify(t.input) },
      })) : undefined,
      usage: {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: data.usage.input_tokens + data.usage.output_tokens,
      },
      model: data.model,
      provider: this.name,
      costUsd: this.calculateCost(data.model, data.usage.input_tokens, data.usage.output_tokens),
      durationMs,
    };
  }
  
  private calculateCost(model: string, inputTokens: number, outputTokens: number): number {
    const pricing: Record<string, { input: number; output: number }> = {
      "claude-3-5-sonnet-20241022": { input: 3, output: 15 },
      "claude-3-5-haiku-20241022": { input: 1, output: 5 },
      "claude-3-opus-20240229": { input: 15, output: 75 },
      "claude-3-sonnet-20240229": { input: 3, output: 15 },
      "claude-3-haiku-20240307": { input: 0.25, output: 1.25 },
    };
    const prices = pricing[model] || pricing["claude-3-5-sonnet-20241022"];
    return (inputTokens * prices.input + outputTokens * prices.output) / 1_000_000;
  }
  
  async listModels(): Promise<ModelInfo[]> {
    return [
      { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet", contextWindow: 200000, maxOutputTokens: 8192, inputPricePerMillion: 3, outputPricePerMillion: 15, capabilities: ["chat", "vision", "function_calling"] },
      { id: "claude-3-5-haiku-20241022", name: "Claude 3.5 Haiku", contextWindow: 200000, maxOutputTokens: 8192, inputPricePerMillion: 1, outputPricePerMillion: 5, capabilities: ["chat", "vision", "function_calling"] },
      { id: "claude-3-opus-20240229", name: "Claude 3 Opus", contextWindow: 200000, maxOutputTokens: 4096, inputPricePerMillion: 15, outputPricePerMillion: 75, capabilities: ["chat", "vision", "function_calling"] },
    ];
  }
}

// OpenRouter Provider (unified access to many models)
class OpenRouterProvider extends AIProvider {
  get name() { return "openrouter"; }
  
  async chat(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const startTime = Date.now();
    
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.config.apiKey}`,
        "HTTP-Referer": "https://cogflow.app",
        "X-Title": "CogFlow",
      },
      body: JSON.stringify({
        model: options.model || "openai/gpt-4o",
        messages: options.messages,
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        top_p: options.topP,
        frequency_penalty: options.frequencyPenalty,
        presence_penalty: options.presencePenalty,
        stop: options.stop,
        response_format: options.responseFormat,
        tools: options.tools,
        tool_choice: options.toolChoice,
      }),
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} - ${error}`);
    }
    
    const data = await response.json();
    const choice = data.choices[0];
    const durationMs = Date.now() - startTime;
    
    return {
      id: data.id,
      content: choice.message.content || "",
      finishReason: choice.finish_reason,
      toolCalls: choice.message.tool_calls,
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
      model: data.model,
      provider: this.name,
      costUsd: data.usage?.total_cost,
      durationMs,
    };
  }
  
  async listModels(): Promise<ModelInfo[]> {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/models", {
        headers: { "Authorization": `Bearer ${this.config.apiKey}` },
      });
      if (!response.ok) return [];
      const data = await response.json();
      return data.data.slice(0, 50).map((m: { id: string; name: string; context_length: number; pricing: { prompt: string; completion: string } }) => ({
        id: m.id,
        name: m.name,
        contextWindow: m.context_length,
        inputPricePerMillion: parseFloat(m.pricing.prompt) * 1_000_000,
        outputPricePerMillion: parseFloat(m.pricing.completion) * 1_000_000,
      }));
    } catch {
      return [];
    }
  }
}

// Ollama Provider (local models)
class OllamaProvider extends AIProvider {
  get name() { return "ollama"; }
  
  async chat(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const startTime = Date.now();
    const baseUrl = this.config.baseUrl || "http://localhost:11434";
    
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: options.model || "llama3.2",
        messages: options.messages,
        stream: false,
        options: {
          temperature: options.temperature,
          top_p: options.topP,
          stop: options.stop,
          num_predict: options.maxTokens,
        },
      }),
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Ollama API error: ${response.status} - ${error}`);
    }
    
    const data = await response.json();
    const durationMs = Date.now() - startTime;
    
    return {
      id: `ollama-${Date.now()}`,
      content: data.message.content,
      finishReason: "stop",
      usage: {
        promptTokens: data.prompt_eval_count || 0,
        completionTokens: data.eval_count || 0,
        totalTokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
      },
      model: data.model,
      provider: this.name,
      costUsd: 0, // Local models are free
      durationMs,
    };
  }
  
  async listModels(): Promise<ModelInfo[]> {
    try {
      const baseUrl = this.config.baseUrl || "http://localhost:11434";
      const response = await fetch(`${baseUrl}/api/tags`);
      if (!response.ok) return [];
      const data = await response.json();
      return data.models.map((m: { name: string; details?: { parameter_size?: string } }) => ({
        id: m.name,
        name: m.name,
        capabilities: ["chat"],
      }));
    } catch {
      return [];
    }
  }
}

// ============================================================================
// UNIFIED AI CLIENT
// ============================================================================

export class UnifiedAIClient {
  private providers: Map<string, AIProvider> = new Map();
  private providerPriority: string[] = [];
  
  constructor() {}
  
  addProvider(id: string, config: ProviderConfig, priority: number = 0) {
    let provider: AIProvider;
    
    switch (config.type) {
      case "openai":
        provider = new OpenAIProvider(config);
        break;
      case "anthropic":
        provider = new AnthropicProvider(config);
        break;
      case "openrouter":
        provider = new OpenRouterProvider(config);
        break;
      case "ollama":
        provider = new OllamaProvider(config);
        break;
      default:
        throw new Error(`Unknown provider type: ${config.type}`);
    }
    
    this.providers.set(id, provider);
    this.providerPriority.push(id);
    this.providerPriority.sort((a, b) => {
      // Higher priority first
      return priority;
    });
  }
  
  removeProvider(id: string) {
    this.providers.delete(id);
    this.providerPriority = this.providerPriority.filter(p => p !== id);
  }
  
  async chat(options: ChatCompletionOptions, preferredProvider?: string): Promise<ChatCompletionResult> {
    const errors: Error[] = [];
    
    // Try preferred provider first
    if (preferredProvider && this.providers.has(preferredProvider)) {
      try {
        return await this.providers.get(preferredProvider)!.chat(options);
      } catch (error) {
        errors.push(error as Error);
        console.warn(`Provider ${preferredProvider} failed, trying fallback...`);
      }
    }
    
    // Try providers in priority order
    for (const providerId of this.providerPriority) {
      if (providerId === preferredProvider) continue; // Already tried
      
      const provider = this.providers.get(providerId);
      if (!provider) continue;
      
      try {
        return await provider.chat(options);
      } catch (error) {
        errors.push(error as Error);
        console.warn(`Provider ${providerId} failed, trying next...`);
      }
    }
    
    throw new Error(`All providers failed: ${errors.map(e => e.message).join("; ")}`);
  }
  
  async listModels(providerId?: string): Promise<{ providerId: string; models: ModelInfo[] }[]> {
    const results: { providerId: string; models: ModelInfo[] }[] = [];
    
    const providerIds = providerId ? [providerId] : Array.from(this.providers.keys());
    
    for (const id of providerIds) {
      const provider = this.providers.get(id);
      if (!provider) continue;
      
      try {
        const models = await provider.listModels();
        results.push({ providerId: id, models });
      } catch (error) {
        console.warn(`Failed to list models for provider ${id}:`, error);
      }
    }
    
    return results;
  }
  
  getProviderIds(): string[] {
    return Array.from(this.providers.keys());
  }
}

// ============================================================================
// BUILT-IN PROVIDER (uses Manus LLM)
// ============================================================================

export async function chatWithBuiltInProvider(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
  const startTime = Date.now();
  
  // Convert messages to the format expected by invokeLLM
  const formattedMessages = options.messages.map(m => ({
    role: m.role,
    content: typeof m.content === 'string' ? m.content : m.content.map(c => {
      if (c.type === 'text') return c.text || '';
      return '';
    }).join(''),
  }));
  
  const response = await invokeLLM({
    messages: formattedMessages as Array<{ role: "system" | "user" | "assistant" | "tool"; content: string }>,
    max_tokens: options.maxTokens,
    response_format: options.responseFormat?.type === 'json_schema' && options.responseFormat.json_schema 
      ? { type: "json_schema" as const, json_schema: options.responseFormat.json_schema as { name: string; schema: Record<string, unknown>; strict?: boolean } } 
      : undefined,
    tools: options.tools,
    tool_choice: options.toolChoice,
  });
  
  const durationMs = Date.now() - startTime;
  const choice = response.choices[0];
  const messageContent = choice.message.content;
  const contentStr = typeof messageContent === 'string' 
    ? messageContent 
    : Array.isArray(messageContent) 
      ? messageContent.map(c => c.type === 'text' ? c.text : '').join('') 
      : '';
  
  return {
    id: response.id || `builtin-${Date.now()}`,
    content: contentStr,
    finishReason: choice.finish_reason as "stop" | "length" | "tool_calls" | "content_filter",
    toolCalls: choice.message.tool_calls,
    usage: {
      promptTokens: response.usage?.prompt_tokens || 0,
      completionTokens: response.usage?.completion_tokens || 0,
      totalTokens: response.usage?.total_tokens || 0,
    },
    model: response.model || "builtin",
    provider: "builtin",
    costUsd: 0, // Built-in provider cost is handled separately
    durationMs,
  };
}

// ============================================================================
// TELEMETRY INTEGRATION
// ============================================================================

export async function chatWithTelemetry(
  client: UnifiedAIClient | null,
  options: ChatCompletionOptions,
  workspaceId?: number,
  preferredProvider?: string
): Promise<ChatCompletionResult> {
  const startTime = Date.now();
  
  try {
    const result = client 
      ? await client.chat(options, preferredProvider)
      : await chatWithBuiltInProvider(options);
    
    // Record telemetry
    if (workspaceId) {
      await createTelemetryEvent({
        workspaceId,
        kernelId: "K1-Provider",
        eventType: "chat_completion",
        payload: {
          model: result.model,
          provider: result.provider,
          tokensUsed: result.usage.totalTokens,
          costUsd: result.costUsd,
          success: true,
        },
        durationMs: result.durationMs,
      });
    }
    
    return result;
  } catch (error) {
    // Record failure telemetry
    if (workspaceId) {
      await createTelemetryEvent({
        workspaceId,
        kernelId: "K1-Provider",
        eventType: "chat_completion_error",
        payload: {
          error: (error as Error).message,
          success: false,
        },
        durationMs: Date.now() - startTime,
      });
    }
    throw error;
  }
}
