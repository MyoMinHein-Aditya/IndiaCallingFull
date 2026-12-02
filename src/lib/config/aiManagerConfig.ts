/**
 * India Calling — AI Manager Configuration
 * 
 * Strict Architectural Separation:
 * AI Manager is the internal application assistant powered by Groq API (openai/gpt-oss-20b).
 * It is completely independent from voice engine's conversational voice pipeline.
 * Model settings, keys, and base URLs must NEVER be shared with or injected into voice engine.
 */

export interface AiManagerConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  isLive: boolean;
  maskedKey: string;
}

export interface AiManagerConfigValidation {
  valid: boolean;
  errors: string[];
  config: AiManagerConfig;
}

// Supported model for India Calling AI Manager
export const SUPPORTED_AI_MANAGER_MODEL = 'openai/gpt-oss-20b';

export class AiManagerConfigService {
  /**
   * Resolves AI Manager configuration using dedicated environment variables
   * with safe backward compatibility fallback.
   */
  getAiManagerConfig(): AiManagerConfig {
    // 1. Dedicated AI Manager namespace takes highest priority
    const rawApiKey = (
      process.env.GROQ_AI_MANAGER_API_KEY ||
      process.env.GROQ_API_KEY ||
      ''
    ).trim();

    // 2. Base URL
    const rawBaseUrl = (
      process.env.GROQ_AI_MANAGER_BASE_URL ||
      process.env.GROQ_BASE_URL ||
      'https://api.groq.com/openai/v1'
    ).trim();

    // 3. Model: Must default strictly to openai/gpt-oss-20b
    let rawModel = (
      process.env.GROQ_AI_MANAGER_MODEL ||
      process.env.GROQ_MODEL ||
      SUPPORTED_AI_MANAGER_MODEL
    ).trim();

    // Guard: Never silently use deprecated llama-3.3-70b-versatile for AI Manager
    if (rawModel === 'llama-3.3-70b-versatile') {
      console.warn(
        `[AiManagerConfig] 'llama-3.3-70b-versatile' is deprecated on Groq developer tier. Overriding to supported model '${SUPPORTED_AI_MANAGER_MODEL}'.`
      );
      rawModel = SUPPORTED_AI_MANAGER_MODEL;
    }

    const isLive = Boolean(
      rawApiKey &&
      rawApiKey.length > 15 &&
      !rawApiKey.startsWith('dummy_') &&
      !rawApiKey.startsWith('mock_')
    );

    let maskedKey = 'NOT_CONFIGURED';
    if (rawApiKey) {
      maskedKey = rawApiKey.length >= 8
        ? `${rawApiKey.substring(0, 4)}...${rawApiKey.substring(rawApiKey.length - 4)}`
        : '****';
    }

    return {
      apiKey: rawApiKey,
      model: rawModel,
      baseUrl: rawBaseUrl,
      isLive,
      maskedKey,
    };
  }

  /**
   * Validates AI Manager configuration and fails clearly with diagnostic details.
   */
  validateAiManagerConfig(): AiManagerConfigValidation {
    const config = this.getAiManagerConfig();
    const errors: string[] = [];

    if (!config.apiKey) {
      errors.push('Missing Groq API key: Neither GROQ_AI_MANAGER_API_KEY nor GROQ_API_KEY is configured in server environment.');
    } else if (!config.isLive) {
      errors.push('Invalid Groq API key: The configured key appears to be a placeholder or dummy key.');
    }

    if (!config.baseUrl) {
      errors.push('Missing Groq Base URL: GROQ_AI_MANAGER_BASE_URL is empty.');
    } else {
      try {
        const parsed = new URL(config.baseUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          errors.push(`Invalid Groq Base URL protocol: ${parsed.protocol}. Expected https://.`);
        }
      } catch {
        errors.push(`Invalid Groq Base URL format: "${config.baseUrl}".`);
      }
    }

    if (!config.model) {
      errors.push('Missing Groq Model: GROQ_AI_MANAGER_MODEL is empty.');
    } else if (config.model === 'llama-3.3-70b-versatile') {
      errors.push('Deprecated Groq Model: llama-3.3-70b-versatile is no longer supported on free/developer tier. Use openai/gpt-oss-20b.');
    }

    return {
      valid: errors.length === 0,
      errors,
      config,
    };
  }
}

export const aiManagerConfig = new AiManagerConfigService();
