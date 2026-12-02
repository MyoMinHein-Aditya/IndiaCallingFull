/**
 * India Calling — Central Voice Agent LLM Registry
 * 
 * Strict Single-Source of Truth for Voice Agent LLM Configuration:
 * - If Azure OpenAI credentials (AZURE_OPENAI_ENDPOINT & AZURE_OPENAI_API_KEY) are set in environment,
 *   Azure OpenAI ('azure') is used with the configured deployment.
 * - Otherwise, voice engine's native built-in provider ('openai') with model 'gpt-4o-mini'
 *   is used automatically, billing seamlessly to the platform wallet.
 * - Application Defaults: Maximum tokens per LLM output: 300, Temperature: 0.15
 * - Server-Side Credential Protection: Never expose keys/endpoints to client
 */

export const FIXED_LLM_PROVIDER = (
  typeof process !== 'undefined' &&
  process.env?.AZURE_OPENAI_ENDPOINT &&
  process.env?.AZURE_OPENAI_API_KEY
) ? ('azure' as const) : ('openai' as const);

export const FIXED_LLM_FAMILY = 'openai' as const;
export const FIXED_LLM_MODEL_FAMILY_NAME = 'GPT-4o mini' as const;

export const DEFAULT_AZURE_DEPLOYMENT = 'gpt-4.1-mini cluster';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
export const DEFAULT_LLM_MAX_TOKENS = 300;
export const DEFAULT_LLM_TEMPERATURE = 0.15;

export class LlmRegistry {
  /**
   * Returns the configured LLM deployment/model name from server-side environment.
   */
  getFixedLlmDeployment(): string {
    if (
      typeof process !== 'undefined' &&
      process.env?.AZURE_OPENAI_ENDPOINT &&
      process.env?.AZURE_OPENAI_API_KEY
    ) {
      return (
        process.env.AZURE_OPENAI_DEPLOYMENT ||
        process.env.AZURE_OPENAI_MODEL ||
        DEFAULT_AZURE_DEPLOYMENT
      ).trim();
    }
    return (
      (typeof process !== 'undefined' && process.env?.OPENAI_MODEL) ||
      DEFAULT_OPENAI_MODEL
    ).trim();
  }

  /**
   * Returns server-side Azure OpenAI / OpenAI configuration for voice engine execution.
   * Only called on the server side. Never expose credentials to frontend.
   */
  getAzureOpenAiConfig() {
    const endpoint = (typeof process !== 'undefined' && process.env?.AZURE_OPENAI_ENDPOINT?.trim()) || null;
    const apiKey = (typeof process !== 'undefined' && process.env?.AZURE_OPENAI_API_KEY?.trim()) || null;
    const apiVersion = (typeof process !== 'undefined' && process.env?.AZURE_OPENAI_API_VERSION?.trim()) || '2024-08-01-preview';
    const hasAzure = Boolean(endpoint && apiKey);
    const deployment = this.getFixedLlmDeployment();

    return {
      provider: hasAzure ? ('azure' as const) : ('openai' as const),
      model: deployment,
      family: FIXED_LLM_FAMILY,
      endpoint,
      apiVersion,
      apiKey,
      hasAzure,
    };
  }

  /**
   * Validates whether an LLM provider identifier is approved for voice engine voice agents.
   * Supports 'openai', 'azure', 'anthropic', 'groq', 'deepseek', 'together'.
   */
  isApprovedLlmProvider(provider?: string | null): boolean {
    if (!provider) return false;
    const clean = String(provider).trim().toLowerCase();
    return (
      clean === 'openai' ||
      clean === 'azure' ||
      clean === 'azure-openai' ||
      clean === 'azure_openai' ||
      clean === 'anthropic' ||
      clean === 'groq' ||
      clean === 'deepseek' ||
      clean === 'together' ||
      clean === 'together_ai'
    );
  }

  /**
   * Validates whether an LLM model identifier or deployment is approved.
   * Permits any non-empty string so users can choose freely across all voice engine-supported models.
   */
  isApprovedLlmModel(model?: string | null): boolean {
    if (!model) return false;
    const clean = String(model).trim();
    return clean.length > 0;
  }

  /**
   * Validates and clamps user-configurable generation parameters.
   * Application standard defaults: Temperature: 0.15, Max Tokens: 300.
   */
  validateLlmParameters(params: {
    temperature?: number | null;
    maxTokens?: number | null;
  }) {
    const rawTemp = params.temperature ?? DEFAULT_LLM_TEMPERATURE;
    const temperature = Math.max(0.0, Math.min(1.0, Number(rawTemp) || DEFAULT_LLM_TEMPERATURE));

    const rawTokens = params.maxTokens ?? DEFAULT_LLM_MAX_TOKENS;
    const maxTokens = Math.max(50, Math.min(4000, Math.round(Number(rawTokens) || DEFAULT_LLM_MAX_TOKENS)));

    return {
      temperature: Number(temperature.toFixed(2)),
      maxTokens,
    };
  }
}

export const llmRegistry = new LlmRegistry();
