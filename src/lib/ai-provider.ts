import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createAnthropic } from '@ai-sdk/anthropic';
import { AIProvider } from './types';

export interface ModelResolution {
  available: boolean;
  provider: AIProvider | 'intelligent-local';
  modelName: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  languageModel?: any;
}

export function resolveLanguageModel(opts: {
  provider?: AIProvider;
  googleModel?: string;
  anthropicModel?: string;
  clientGoogleKey?: string;
  clientAnthropicKey?: string;
}): ModelResolution {
  const preferred = opts.provider || 'google';
  const googleKey =
    opts.clientGoogleKey?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    '';
  const anthropicKey =
    opts.clientAnthropicKey?.trim() || process.env.ANTHROPIC_API_KEY || '';

  if (preferred === 'google' && googleKey) {
    const google = createGoogleGenerativeAI({ apiKey: googleKey });
    const modelName = opts.googleModel || 'gemini-2.5-flash';
    return {
      available: true,
      provider: 'google',
      modelName,
      languageModel: google(modelName),
    };
  }

  if (preferred === 'anthropic' && anthropicKey) {
    const anthropic = createAnthropic({ apiKey: anthropicKey });
    const modelName = opts.anthropicModel || 'claude-sonnet-4-5';
    return {
      available: true,
      provider: 'anthropic',
      modelName,
      languageModel: anthropic(modelName),
    };
  }

  // Fallback to whichever key IS configured
  if (googleKey) {
    const google = createGoogleGenerativeAI({ apiKey: googleKey });
    const modelName = opts.googleModel || 'gemini-2.5-flash';
    return {
      available: true,
      provider: 'google',
      modelName,
      languageModel: google(modelName),
    };
  }

  if (anthropicKey) {
    const anthropic = createAnthropic({ apiKey: anthropicKey });
    const modelName = opts.anthropicModel || 'claude-sonnet-4-5';
    return {
      available: true,
      provider: 'anthropic',
      modelName,
      languageModel: anthropic(modelName),
    };
  }

  return {
    available: false,
    provider: 'intelligent-local',
    modelName: 'calm-local-orchestrator',
  };
}
