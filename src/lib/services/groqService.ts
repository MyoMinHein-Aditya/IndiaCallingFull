/**
 * India Calling — Enterprise Groq AI Integration Service (AI Manager Only)
 * 
 * Strict System Separation:
 * - This service exclusively powers AI System A: India Calling AI Manager (Internal Application Assistant).
 * - Primary model: openai/gpt-oss-20b (Groq API, OpenAI-compatible chat completions)
 * - Base URL: https://api.groq.com/openai/v1
 * - This service is NEVER used for voice engine live telephone conversations.
 * - voice engine's conversational LLM, STT/TTS, and voice pipeline remain strictly independent.
 * 
 * Error Handling & Resilience Rules:
 * - DO NOT retry permanent failures: HTTP 400, 401, 403, 404, invalid model.
 * - Retry transient network failures and eligible HTTP 429/5xx responses using bounded backoff (max 2 retries).
 * - Capture and preserve underlying network causes (DNS, TLS, socket timeout) without hiding errors.
 * - Transparent fallback: clearly marks responses with engine ('groq' vs 'local'), isFallback flag, and providerError.
 */

import { SUPPORTED_AI_MANAGER_MODEL, aiManagerConfig } from '@/lib/config/aiManagerConfig';
import { aiResponseFormatter } from '@/lib/services/aiResponseFormatter';
import { groqRateLimiter } from '@/lib/services/groqRateLimiter';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: {
      name: string;
      arguments: string;
    };
  }>;
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, any>;
      required?: string[];
      additionalProperties?: boolean;
    };
  };
}

export interface GroqCompletionOptions {
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  toolChoice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } };
  model?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
  disableFallback?: boolean;
  organizationId?: string;
}

export interface ProviderErrorDetail {
  code: string;
  message: string;
  status?: number;
  details?: any;
}

export interface GroqCompletionResult {
  content: string | null;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, any>;
  }>;
  model: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  isFallback: boolean;
  engine: 'groq' | 'local';
  providerError?: ProviderErrorDetail;
}

export class GroqService {
  /**
   * Returns current configuration snapshot from centralized AI Manager config.
   */
  public getConfig() {
    return aiManagerConfig.getAiManagerConfig();
  }

  public get isLive(): boolean {
    return aiManagerConfig.getAiManagerConfig().isLive;
  }

  public getMaskedApiKey(): string {
    return aiManagerConfig.getAiManagerConfig().maskedKey;
  }

  public getPrimaryModel(): string {
    return aiManagerConfig.getAiManagerConfig().model;
  }

  public getBaseUrl(): string {
    return aiManagerConfig.getAiManagerConfig().baseUrl;
  }

  /**
   * Diagnoses underlying errors (DNS, network, TLS, HTTP) with rich diagnostic info.
   */
  public diagnoseError(err: any, status?: number, body?: string): ProviderErrorDetail {
    if (status) {
      if (status === 404) {
        return {
          code: 'MODEL_NOT_FOUND',
          message: `Groq model not found or deprecated: ${body || 'HTTP 404'}`,
          status,
          details: body,
        };
      }
      if (status === 401) {
        return {
          code: 'AUTHENTICATION_FAILED',
          message: `Invalid or missing Groq API key: ${body || 'HTTP 401 Unauthorized'}`,
          status,
          details: body,
        };
      }
      if (status === 403) {
        return {
          code: 'ACCESS_FORBIDDEN',
          message: `Groq API access forbidden: ${body || 'HTTP 403 Forbidden'}`,
          status,
          details: body,
        };
      }
      if (status === 400) {
        return {
          code: 'BAD_REQUEST_SCHEMA_ERROR',
          message: `Groq request or tool parameters invalid: ${body || 'HTTP 400 Bad Request'}`,
          status,
          details: body,
        };
      }
      if (status === 429) {
        return {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Groq rate limit reached: ${body || 'HTTP 429 Too Many Requests'}`,
          status,
          details: body,
        };
      }
      if (status >= 500) {
        return {
          code: 'GROQ_SERVER_ERROR',
          message: `Groq upstream server error: HTTP ${status}`,
          status,
          details: body,
        };
      }
    }

    if (err) {
      if (err.name === 'AbortError') {
        return {
          code: 'TIMEOUT_ERROR',
          message: `Groq request timed out. Underlying: ${err.message}`,
          details: { name: err.name },
        };
      }

      // Check cause object in Node 18+ undici fetch errors
      const cause = err.cause;
      if (cause) {
        if (cause.code === 'ENOTFOUND') {
          return {
            code: 'DNS_RESOLUTION_ERROR',
            message: `DNS resolution failed for Groq host. Could not resolve host. Underlying code: ENOTFOUND.`,
            details: { code: cause.code, hostname: cause.hostname, syscall: cause.syscall },
          };
        }
        if (cause.code === 'ECONNREFUSED') {
          return {
            code: 'CONNECTION_REFUSED',
            message: `Connection refused by Groq endpoint. Underlying code: ECONNREFUSED.`,
            details: { code: cause.code, address: cause.address, port: cause.port },
          };
        }
        if (cause.code === 'ETIMEDOUT' || cause.code === 'UND_ERR_CONNECT_TIMEOUT') {
          return {
            code: 'NETWORK_TIMEOUT',
            message: `Network timeout connecting to Groq API (${cause.code}).`,
            details: { code: cause.code },
          };
        }
        if (cause.code === 'ECONNRESET') {
          return {
            code: 'CONNECTION_RESET',
            message: `Network connection reset while communicating with Groq API.`,
            details: { code: cause.code },
          };
        }
      }

      return {
        code: 'NETWORK_ERROR',
        message: `Network error connecting to Groq: ${err.message}`,
        details: { message: err.message, cause: err.cause },
      };
    }

    return {
      code: 'UNKNOWN_ERROR',
      message: 'An unknown error occurred during Groq invocation.',
    };
  }

  /**
   * Executes chat completion using Groq API with bounded retries,
   * non-retryable permanent error detection, and transparent local fallback.
   */
  public async chatCompletion(options: GroqCompletionOptions): Promise<GroqCompletionResult> {
    const config = this.getConfig();
    const {
      messages,
      tools,
      toolChoice = 'auto',
      model = config.model || SUPPORTED_AI_MANAGER_MODEL,
      temperature = 0.2,
      maxTokens = 768, // Sensible default token budget (was 2048)
      jsonMode = false,
      timeoutMs = 30000,
      disableFallback = false,
      organizationId = 'global',
    } = options;

    // Fail early if no live Groq API key is present
    if (!config.isLive) {
      const authError: ProviderErrorDetail = {
        code: 'GROQ_API_KEY_MISSING',
        message: 'Groq API key is not configured. Set GROQ_AI_MANAGER_API_KEY in server environment.',
      };
      if (disableFallback) {
        throw new Error(authError.message);
      }
      return this.localDeterministicFallback(messages, tools, authError);
    }

    const payload: Record<string, any> = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    };

    if (jsonMode) {
      payload.response_format = { type: 'json_object' };
    }

    if (tools && tools.length > 0) {
      payload.tools = tools;
      payload.tool_choice = toolChoice;
    }

    // Token-aware capacity management (Groq 8000 TPM model limit)
    const promptTokensEstimate = groqRateLimiter.estimateTokens(payload);
    const totalEstimatedTokens = promptTokensEstimate + maxTokens;

    const capacityDecision = await groqRateLimiter.acquireCapacity({
      estimatedTokens: totalEstimatedTokens,
      organizationId,
      timeoutMs: 4000,
    });

    if (!capacityDecision.allowed) {
      const rateLimitError: ProviderErrorDetail = {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Groq capacity reached (${capacityDecision.reason || 'TPM Limit 8000'}). Current TPM: ${capacityDecision.currentTpm}/6500. Retry in ${Math.ceil((capacityDecision.retryAfterMs || 3000) / 1000)}s.`,
      };

      console.warn(`[GroqService] Rate limiter engaged before dispatch: ${rateLimitError.message}`);

      if (disableFallback) {
        throw new Error(rateLimitError.message);
      }
      return this.localDeterministicFallback(messages, tools, rateLimitError);
    }

    let lastErrorDiagnostic: ProviderErrorDetail | null = null;
    const maxRetries = 2; // Strict bounded retry: maximum 2 retry attempts for transient errors only

    try {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

          const response = await fetch(`${config.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            const status = response.status;
            let errorBody = '';
            try {
              errorBody = await response.text();
            } catch {
              errorBody = response.statusText;
            }

            const diagnostic = this.diagnoseError(null, status, errorBody);
            lastErrorDiagnostic = diagnostic;

            // PERMANENT FAILURES: Do NOT retry 400, 401, 403, 404
            if (status === 400 || status === 401 || status === 403 || status === 404) {
              console.error(`[GroqService] Permanent failure HTTP ${status} (${diagnostic.code}):`, errorBody);
              if (disableFallback) {
                throw new Error(`Groq permanent failure HTTP ${status} [${diagnostic.code}]: ${errorBody}`);
              }
              return this.localDeterministicFallback(messages, tools, diagnostic);
            }

            // TRANSIENT FAILURE 1: 429 Rate Limits (parse retry-after header and error message)
            if (status === 429) {
              const retryDelayMs = groqRateLimiter.parseRetryDelay(errorBody, response.headers);
              groqRateLimiter.recordRateLimitHit(retryDelayMs);

              if (attempt < maxRetries && retryDelayMs <= 5000) {
                console.warn(`[GroqService] Rate limit (429) received. Waiting ${retryDelayMs}ms per Groq instructions (attempt ${attempt + 1}/${maxRetries})...`);
                await new Promise((r) => setTimeout(r, retryDelayMs));
                continue;
              } else {
                console.warn(`[GroqService] Rate limit (429) wait of ${retryDelayMs}ms exceeds threshold or retries exhausted. Yielding to local fallback.`);
                break;
              }
            }

            // TRANSIENT FAILURE 2: 5xx Upstream Server Errors (retry with backoff)
            if (status >= 500 && attempt < maxRetries) {
              const backoffMs = Math.pow(2, attempt) * 1000 + Math.random() * 300;
              console.warn(`[GroqService] Server error (${status}). Bounded retry ${attempt + 1}/${maxRetries} in ${backoffMs.toFixed(0)}ms...`);
              await new Promise((r) => setTimeout(r, backoffMs));
              continue;
            }

            // If retries exhausted for 429 or 5xx, break out to fallback
            break;
          }

          const data = await response.json();
          const choice = data.choices?.[0];
          if (!choice) {
            throw new Error('Groq returned empty choices in completion response.');
          }

          // Record token usage in telemetry
          const totalTokens = data.usage?.total_tokens || (promptTokensEstimate + 100);
          await groqRateLimiter.recordTokenUsage(totalTokens);

          const assistantMsg = choice.message;
          let parsedToolCalls: Array<{ id: string; name: string; arguments: Record<string, any> }> | undefined = undefined;

          if (assistantMsg.tool_calls && Array.isArray(assistantMsg.tool_calls)) {
            parsedToolCalls = assistantMsg.tool_calls.map((tc: any) => {
              let parsedArgs: Record<string, any> = {};
              try {
                parsedArgs = typeof tc.function?.arguments === 'string'
                  ? JSON.parse(tc.function.arguments)
                  : (tc.function?.arguments || {});
              } catch {
                parsedArgs = { raw: tc.function?.arguments };
              }
              return {
                id: tc.id,
                name: tc.function?.name,
                arguments: parsedArgs,
              };
            });
          }

          return {
            content: assistantMsg.content || null,
            toolCalls: parsedToolCalls,
            model: data.model || model,
            usage: data.usage
              ? {
                  promptTokens: data.usage.prompt_tokens,
                  completionTokens: data.usage.completion_tokens,
                  totalTokens: data.usage.total_tokens,
                }
              : undefined,
            isFallback: false,
            engine: 'groq',
          };
        } catch (err: any) {
          const diagnostic = this.diagnoseError(err);
          lastErrorDiagnostic = diagnostic;

          console.warn(`[GroqService] Network error on attempt ${attempt + 1}/${maxRetries + 1} (${diagnostic.code}):`, err.message);

          // Transient network retry
          if (attempt < maxRetries) {
            const backoff = 1000 * (attempt + 1);
            await new Promise((r) => setTimeout(r, backoff));
          }
        }
      }
    } finally {
      // Always release concurrency slot
      groqRateLimiter.releaseCapacity(organizationId);
    }

    // All retries failed or permanent error encountered
    if (disableFallback) {
      throw new Error(
        lastErrorDiagnostic?.message || 'Groq AI Manager request failed after bounded retries.'
      );
    }

    console.warn(`[GroqService] Groq failed. Engaging transparent local fallback engine. Reason: ${lastErrorDiagnostic?.code} - ${lastErrorDiagnostic?.message}`);
    return this.localDeterministicFallback(messages, tools, lastErrorDiagnostic || undefined);
  }

  /**
   * Deterministic local fallback parser.
   * Understands natural language instructions for Agent creation, Configuration,
   * Campaigns, Analysis, Knowledge, and Billing, selecting the appropriate tool.
   * Clearly marked with engine: 'local', isFallback: true, and providerError.
   */
  public localDeterministicFallback(
    messages: ChatMessage[],
    tools?: ToolDefinition[],
    providerError?: ProviderErrorDetail
  ): GroqCompletionResult {
    const userMessages = messages.filter((m) => m.role === 'user');
    const lastUserMessage = userMessages[userMessages.length - 1]?.content || '';
    const lower = lastUserMessage.toLowerCase();

    // Check if previous message was tool result
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === 'tool') {
      try {
        const toolResult = JSON.parse(lastMessage.content);
        const formatted = aiResponseFormatter.formatToolResult(lastMessage.name || 'operation', toolResult);
        return {
          content: formatted,
          model: 'local-deterministic-engine',
          isFallback: true,
          engine: 'local',
          providerError,
        };
      } catch {
        return {
          content: `The requested action has been completed.\n\n${lastMessage.content}`,
          model: 'local-deterministic-engine',
          isFallback: true,
          engine: 'local',
          providerError,
        };
      }
    }

    // 1. List / Query Agents: "What agents do I have", "list voice agents", "show agents"
    if (
      (lower.includes('what') || lower.includes('list') || lower.includes('show') || lower.includes('get')) &&
      (lower.includes('agent') || lower.includes('assistants'))
    ) {
      return {
        content: `I will retrieve the list of voice agents configured for your organization.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_get_agents`,
            name: 'get_agents',
            arguments: {},
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 2. Agent Creation: "Create a Hindi female real estate outbound calling agent for Project A"
    if (
      (lower.includes('create') || lower.includes('build') || lower.includes('setup')) &&
      (lower.includes('agent') || lower.includes('assistant') || lower.includes('caller'))
    ) {
      let language = 'hi-IN';
      if (lower.includes('english')) language = 'en-IN';
      if (lower.includes('marathi')) language = 'mr-IN';
      if (lower.includes('tamil')) language = 'ta-IN';

      let gender: 'Female' | 'Male' = 'Female';
      if (lower.includes('male') && !lower.includes('female')) gender = 'Male';

      let voiceId = gender === 'Female' ? 'swara' : 'shaan';
      if (language === 'mr-IN') voiceId = 'sneha';
      if (language === 'ta-IN') voiceId = 'priya';

      let mode: 'OUTBOUND' | 'INBOUND' = lower.includes('inbound') ? 'INBOUND' : 'OUTBOUND';

      let projectName: string | undefined = undefined;
      const projectMatch = lastUserMessage.match(/project\s+([A-Za-z0-9_\-\s]+?)(?:$|\.|\,)/i);
      if (projectMatch) projectName = projectMatch[1].trim();

      return {
        content: `I have prepared the configuration plan for your new voice agent. I will create and synchronize the agent with the voice calling engine.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_create_agent`,
            name: 'create_agent',
            arguments: {
              prompt: lastUserMessage,
              agentMode: mode,
              language,
              voiceGender: gender,
              voiceId,
              projectName,
            },
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 3. Campaign Creation
    if (
      (lower.includes('create') || lower.includes('schedule') || lower.includes('start')) &&
      lower.includes('campaign')
    ) {
      let projectName: string | undefined = undefined;
      const projectMatch = lastUserMessage.match(/project\s+([A-Za-z0-9_\-\s]+?)(?:$|\.|\,)/i);
      if (projectMatch) projectName = projectMatch[1].trim();

      return {
        content: `I will inspect your eligible agents and configure an outbound campaign.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_create_campaign`,
            name: 'create_campaign',
            arguments: {
              name: projectName ? `${projectName} Outbound Campaign` : 'Outbound Calling Campaign',
              projectName,
              scheduleType: 'IMMEDIATE',
            },
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 4. List Campaigns
    if (
      (lower.includes('list') || lower.includes('show') || lower.includes('get')) &&
      lower.includes('campaign')
    ) {
      return {
        content: `I am retrieving the active and scheduled campaigns for your organization.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_get_campaigns`,
            name: 'get_campaigns',
            arguments: {},
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 5. Campaign / Call Analysis
    if (
      lower.includes('analyze') ||
      lower.includes('analysis') ||
      lower.includes('insights') ||
      (lower.includes('how did') && lower.includes('campaign'))
    ) {
      return {
        content: `I am analyzing the call logs, transcripts, and lead qualification extractions.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_analyze_campaign`,
            name: 'analyze_campaign',
            arguments: {},
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 6. Call Analytics
    if (lower.includes('analytics') || lower.includes('metrics') || lower.includes('performance')) {
      return {
        content: `I am retrieving the aggregate call analytics and qualification statistics.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_analytics`,
            name: 'get_call_analytics',
            arguments: {},
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 7. Knowledge Base
    if (
      lower.includes('knowledge') ||
      lower.includes('document') ||
      lower.includes('faq') ||
      lower.includes('policy')
    ) {
      return {
        content: `I am querying your organization's knowledge base documents.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_get_knowledge`,
            name: 'get_knowledge_base_references',
            arguments: {
              query: lastUserMessage,
            },
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 8. Billing / Usage
    if (
      lower.includes('billing') ||
      lower.includes('usage') ||
      lower.includes('invoice') ||
      lower.includes('balance') ||
      lower.includes('cost')
    ) {
      return {
        content: `I am retrieving your current billing ledger, wallet balance, and telephony consumption.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_billing`,
            name: 'get_billing_summary',
            arguments: {},
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // 9. Voices Query
    if (lower.includes('voice') || lower.includes('accent')) {
      return {
        content: `Retrieving available Indic and multi-lingual voice synthesizers.`,
        toolCalls: [
          {
            id: `call_${Date.now()}_voices`,
            name: 'get_available_voices',
            arguments: {},
          },
        ],
        model: 'local-deterministic-engine',
        isFallback: true,
        engine: 'local',
        providerError,
      };
    }

    // Default conversational response
    return {
      content: `Namaste! I am your India Calling AI Manager. I can configure Indic voice agents, launch compliance-checked campaigns, analyze call performance, query your knowledge base, and check billing. How would you like to proceed?`,
      model: 'local-deterministic-engine',
      isFallback: true,
      engine: 'local',
      providerError,
    };
  }
}

export const groqService = new GroqService();
