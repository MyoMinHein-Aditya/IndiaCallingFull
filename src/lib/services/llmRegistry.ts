/**
 * India Calling — Central Azure OpenAI LLM Registry
 * 
 * Strict Single-Source of Truth for Voice Agent LLM Configuration:
 * - Fixed LLM Provider: Azure OpenAI ('azure')
 * - Fixed Model Family: GPT-4.1 mini ('openai' / 'gpt-4.1-mini cluster')
 * - Fixed Azure Deployment: Configured Azure GPT-4.1 mini deployment name ('gpt-4.1-mini cluster')
 * - Application Defaults: Maximum tokens per LLM output: 300, Temperature: 0.15
 * - Server-Side Credential Protection: Never expose Azure keys/endpoints to client
 * 
 * NOTE: India Calling's internal AI Manager uses a separate, dedicated Groq configuration
 * and is NOT governed by this Bolna LLM registry.
 */

export const FIXED_LLM_PROVIDER = 'azure' as const;
export const FIXED_LLM_FAMILY = 'openai' as const;
export const FIXED_LLM_MODEL_FAMILY_NAME = 'gpt-4.1-mini cluster' as const;

// Exact default model & deployment identifier as specified in Agent Studio UI screenshot
export const DEFAULT_AZURE_DEPLOYMENT = 'gpt-4.1-mini cluster';
export const DEFAULT_LLM_MAX_TOKENS = 300;
export const DEFAULT_LLM_TEMPERATURE = 0.15;

/**
 * Returns the configured Azure OpenAI deployment name from server-side environment.
 */
export function getFixedLlmDeployment(): string {
  return (
    process.env.AZURE_OPENAI_DEPLOYMENT ||
    process.env.AZURE_OPENAI_MODEL ||
    DEFAULT_AZURE_DEPLOYMENT
  ).trim();
}

/**
 * Returns server-side Azure OpenAI configuration for Bolna Cloud execution.
 * Only called on the server side. Never expose credentials to frontend.
 */
export function getAzureOpenAiConfig() {
  const deployment = getFixedLlmDeployment();
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT?.trim() || null;
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION?.trim() || '2024-08-01-preview';
  const apiKey = process.env.AZURE_OPENAI_API_KEY?.trim() || null;

  return {
    provider: FIXED_LLM_PROVIDER,
    model: deployment,
    family: FIXED_LLM_FAMILY,
    endpoint,
    apiVersion,
    apiKey,
  };
}

/**
 * Validates whether an LLM provider identifier is approved for Bolna voice agents.
 * Only 'azure' or 'azure-openai' or 'azure_openai' is approved.
 */
export function isApprovedLlmProvider(provider?: string | null): boolean {
  if (!provider) return false;
  const clean = String(provider).trim().toLowerCase();
  return (
    clean === 'azure' ||
    clean === 'azure-openai' ||
    clean === 'azure_openai'
  );
}

/**
 * Validates whether an LLM model identifier or deployment is approved.
 */
export function isApprovedLlmModel(model?: string | null): boolean {
  if (!model) return false;
  const clean = String(model).trim().toLowerCase();
  const configured = getFixedLlmDeployment().toLowerCase();
  return (
    clean === 'gpt-4.1-mini cluster' ||
    clean === 'gpt-4.1-mini' ||
    clean === 'gpt-4.1mini' ||
    clean === 'azure/gpt-4.1-mini cluster' ||
    clean === 'azure/gpt-4.1-mini' ||
    clean === configured ||
    clean === `azure/${configured}`
  );
}

/**
 * Validates and clamps user-configurable generation parameters.
 * Application standard defaults: Temperature: 0.15, Max Tokens: 300.
 */
export function validateLlmParameters(params: {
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
