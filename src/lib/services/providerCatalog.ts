/**
 * India Calling — Comprehensive IndiaCalling Voice AI Provider, Model & Language Catalog
 * Single Source of Truth for all selectable providers, models, voices, and languages in voice engine.ai.
 */

import { SARVAM_VOICES } from './sarvamVoices';

function sarvamVoiceOptions(): VoiceOption[] {
  return Object.entries(SARVAM_VOICES).flatMap(([model, rows]) =>
    rows.map(([id, name, gender, languages]) => ({ id, name, displayName: name, gender, model, languages: languages.split(' ') }))
  );
}

export interface ModelOption {
  id: string;
  name: string;
  description?: string;
  recommended?: boolean;
}

export interface VoiceOption {
  id: string;
  name: string;
  displayName: string;
  gender: 'female' | 'male' | 'neutral';
  language?: string;
  previewUrl?: string;
  /** Set when the voice only works with one model of its provider. */
  model?: string;
  /** Languages the voice is offered for. */
  languages?: string[];
}

export interface LlmProviderOption {
  id: string;
  name: string;
  description?: string;
  badge?: string;
  models: ModelOption[];
}

export interface TtsProviderOption {
  id: string;
  name: string;
  description?: string;
  models: ModelOption[];
  voices: VoiceOption[];
}

export interface SttProviderOption {
  id: string;
  name: string;
  description?: string;
  models: ModelOption[];
}

export interface TelephonyProviderOption {
  id: string;
  name: string;
  description: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  region: 'India' | 'International';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  // Indic Languages
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', region: 'India' },
  { code: 'en-IN', name: 'Indian English', nativeName: 'English (India)', region: 'India' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी', region: 'India' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', region: 'India' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', region: 'India' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা', region: 'India' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી', region: 'India' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', region: 'India' },
  { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം', region: 'India' },
  { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', region: 'India' },
  { code: 'or-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', region: 'India' },
  { code: 'ur-IN', name: 'Urdu', nativeName: 'اردو', region: 'India' },

  // Global Languages
  { code: 'en', name: 'English (US/UK)', nativeName: 'English (Global)', region: 'International' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', region: 'International' },
  { code: 'fr', name: 'French', nativeName: 'Français', region: 'International' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', region: 'International' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', region: 'International' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', region: 'International' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', region: 'International' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', region: 'International' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', region: 'International' },
];

export const SUPPORTED_LLM_PROVIDERS: LlmProviderOption[] = [
  {
    id: 'openai',
    name: 'OpenAI (Voice engine Native Integrated)',
    badge: 'Recommended',
    models: [
      { id: 'gpt-4o-mini', name: 'GPT-4o mini', description: 'Fast, low latency (~200ms TTFT), cost-efficient', recommended: true },
      { id: 'gpt-4o', name: 'GPT-4o', description: 'High reasoning, complex multi-turn conversation' },
      { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', description: 'Extended context and high precision' },
      { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', description: 'Legacy fast conversational model' },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    models: [
      { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', description: 'Nuanced, human-like reasoning & tone' },
      { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', description: 'Ultra-fast low-latency responses' },
      { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', description: 'Deep analysis and enterprise reasoning' },
    ],
  },
  {
    id: 'groq',
    name: 'Groq Cloud LPU',
    badge: 'Ultra Fast',
    models: [
      { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B Versatile', description: 'Fast inference on Groq hardware' },
      { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B Instant', description: 'Sub-100ms ultra low latency' },
      { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B', description: 'Balanced MoE architecture' },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek Chat (V3)', description: 'Affordable, strong conversational reasoning' },
      { id: 'deepseek-coder', name: 'DeepSeek Coder', description: 'Specialized logic adherence' },
    ],
  },
  {
    id: 'together',
    name: 'Together AI',
    models: [
      { id: 'meta-llama/Llama-3-70b-chat-hf', name: 'Llama 3 70B Chat', description: 'Open-weights high fidelity model' },
      { id: 'mistralai/Mixtral-8x7B-Instruct-v0.1', name: 'Mixtral 8x7B Instruct', description: 'High speed instruction following' },
    ],
  },
  {
    id: 'azure',
    name: 'Azure OpenAI (Enterprise)',
    badge: 'BYO Keys',
    models: [
      { id: 'azure/gpt-4o-mini', name: 'Azure GPT-4o mini', description: 'Enterprise private Azure deployment' },
      { id: 'azure/gpt-4.1-mini cluster', name: 'Azure GPT-4.1 mini cluster', description: 'Dedicated enterprise deployment' },
    ],
  },
];

export const SUPPORTED_TTS_PROVIDERS: TtsProviderOption[] = [
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    models: [
      { id: 'eleven_multilingual_v2', name: 'Eleven Multilingual v2', description: 'Authentic accents across 29 languages', recommended: true },
      { id: 'eleven_turbo_v2_5', name: 'Eleven Turbo v2.5', description: 'Ultra-low latency streaming synthesis' },
      { id: 'eleven_monolingual_v1', name: 'Eleven Monolingual v1', description: 'Standard English voice' },
    ],
    voices: [
      { id: 'OtEfb2LVzIE45wdYe54M', name: 'Zara', displayName: 'Zara (Hindi/English Soft & Professional)', gender: 'female', previewUrl: 'https://api.us.elevenlabs.io/v1/voices/OtEfb2LVzIE45wdYe54M/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImVuIiwibW9kZWxfaWQiOiJlbGV2ZW5fdHVyYm9fdjJfNSJ9' },
      { id: 'OUBnvvuqEKdDWtapoJFn', name: 'Tia Mirza', displayName: 'Tia Mirza (Crisp & Commanding)', gender: 'female', previewUrl: 'https://api.us.elevenlabs.io/v1/voices/OUBnvvuqEKdDWtapoJFn/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImVuIiwibW9kZWxfaWQiOiJlbGV2ZW5fdHVyYm9fdjJfNSJ9' },
      { id: 'alWugLlPyj1LlYQixkjj', name: 'Hemang', displayName: 'Hemang (Real Conversational Tone)', gender: 'male', previewUrl: 'https://api.us.elevenlabs.io/v1/voices/alWugLlPyj1LlYQixkjj/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImFyIiwibW9kZWxfaWQiOiJlbGV2ZW5fbXVsdGlsaW5ndWFsX3YyIn0%3D' },
      { id: 'LyvXbKHwQHraFuT7Rz7K', name: 'Vivek', displayName: 'Vivek (Real and Natural Male)', gender: 'male', previewUrl: 'https://api.us.elevenlabs.io/v1/voices/LyvXbKHwQHraFuT7Rz7K/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImhpIiwibW9kZWxfaWQiOiJlbGV2ZW5fbXVsdGlsaW5ndWFsX3YyIn0%3D' },
      { id: 'IkSv4tkouLJ6kYsQA7XD', name: 'Angelica', displayName: 'Angelica (Warm & Conversational)', gender: 'female' },
      { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', displayName: 'Rachel (Calm & Professional)', gender: 'female' },
      { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', displayName: 'Adam (Deep Professional Voice)', gender: 'male' },
      { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian', displayName: 'Brian (Natural Conversational)', gender: 'male' },
      { id: 'IKne3meq5aSn9XLyUdCD', name: 'Charlie', displayName: 'Charlie (Energetic & Friendly)', gender: 'male' },
      { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah', displayName: 'Sarah (Courteous Specialist)', gender: 'female' },
    ],
  },
  {
    id: 'sarvam',
    name: 'Sarvam AI (Native Indic)',
    models: [
      { id: 'bulbul:v3', name: 'Bulbul v3', description: '16 voices, each speaks 11 Indian languages', recommended: true },
      { id: 'bulbul:v4-flash', name: 'Bulbul v4 Flash', description: 'Faster first audio, voices tuned per language and use case' },
    ],
    voices: sarvamVoiceOptions(),
  },
  {
    id: 'cartesia',
    name: 'Cartesia Sonic',
    models: [
      { id: 'sonic-multilingual', name: 'Sonic Multilingual', description: 'Ultra-fast sub-120ms speech generation' },
      { id: 'sonic-english', name: 'Sonic English', description: 'Fast English natural speech' },
    ],
    voices: [
      { id: 'barbershop-man', name: 'Barbershop Man', displayName: 'Barbershop Man (Warm Male)', gender: 'male' },
      { id: 'news-anchor', name: 'News Anchor', displayName: 'News Anchor (Clear & Articulate)', gender: 'female' },
      { id: 'support-lady', name: 'Customer Support Lady', displayName: 'Customer Support (Empathetic)', gender: 'female' },
    ],
  },
  {
    id: 'deepgram',
    name: 'Deepgram Aura',
    models: [
      { id: 'aura-asteria-en', name: 'Aura Asteria', description: 'Deepgram streaming voice' },
      { id: 'aura-luna-en', name: 'Aura Luna', description: 'Deepgram streaming voice' },
      { id: 'aura-orion-en', name: 'Aura Orion', description: 'Deepgram streaming voice' },
      { id: 'aura-zeus-en', name: 'Aura Zeus', description: 'Deepgram streaming voice' },
    ],
    voices: [
      { id: 'asteria', name: 'Asteria', displayName: 'Asteria (English Female)', gender: 'female' },
      { id: 'luna', name: 'Luna', displayName: 'Luna (English Female)', gender: 'female' },
      { id: 'orion', name: 'Orion', displayName: 'Orion (English Male)', gender: 'male' },
      { id: 'zeus', name: 'Zeus', displayName: 'Zeus (English Male)', gender: 'male' },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI TTS',
    models: [
      { id: 'tts-1', name: 'TTS-1', description: 'Low latency streaming voice' },
      { id: 'tts-1-hd', name: 'TTS-1 HD', description: 'High definition audio' },
    ],
    voices: [
      { id: 'alloy', name: 'Alloy', displayName: 'Alloy (Balanced)', gender: 'neutral' },
      { id: 'echo', name: 'Echo', displayName: 'Echo (Calm Male)', gender: 'male' },
      { id: 'fable', name: 'Fable', displayName: 'Fable (British Accented)', gender: 'neutral' },
      { id: 'onyx', name: 'Onyx', displayName: 'Onyx (Deep Male)', gender: 'male' },
      { id: 'nova', name: 'Nova', displayName: 'Nova (Warm Female)', gender: 'female' },
      { id: 'shimmer', name: 'Shimmer', displayName: 'Shimmer (Expressive Female)', gender: 'female' },
    ],
  },
];

export const SUPPORTED_STT_PROVIDERS: SttProviderOption[] = [
  {
    id: 'deepgram',
    name: 'Deepgram STT (Streaming)',
    models: [
      { id: 'nova-2', name: 'Nova-2 (Multilingual & Indic)', description: 'Recommended for Hindi, Hinglish and all Indian languages', recommended: true },
      { id: 'nova-3', name: 'Nova-3 (English Only)', description: 'Fastest English-only speech recognition (94.2% WER)' },
      { id: 'general', name: 'General', description: 'Base transcription model' },
    ],
  },
  {
    id: 'sarvam',
    name: 'Sarvam AI Saarika',
    models: [
      { id: 'saarika:v1', name: 'Saarika v1 (Indic)', description: 'Trained on 10 Indian regional languages + Hinglish' },
    ],
  },
  {
    id: 'azure',
    name: 'Azure Speech Service',
    models: [
      { id: 'azure-stt', name: 'Azure Speech to Text', description: 'Enterprise speech recognition across 80+ languages' },
    ],
  },
  {
    id: 'google',
    name: 'Google Cloud Speech (Chirp)',
    models: [
      { id: 'chirp_v2', name: 'Chirp v2', description: 'Google multilingual foundation speech model' },
    ],
  },
];

export const SUPPORTED_TELEPHONY_PROVIDERS: TelephonyProviderOption[] = [
  { id: 'plivo', name: 'Plivo (Default)', description: 'Fast SIP termination, low latency Indian and international routes' },
  { id: 'twilio', name: 'Twilio', description: 'Global carrier network with programmable voice' },
  { id: 'exotel', name: 'Exotel (India Direct DLT)', description: 'Direct Indian carrier termination with TRAI 140/160 compliance' },
  { id: 'vobiz', name: 'Vobiz Cloud', description: 'Cost-effective Indian SIP routing' },
  { id: 'sip-trunk', name: 'Custom SIP Trunk', description: 'Bring your own PBX, Asterisk, or FreeSWITCH gateway' },
];

export class ProviderCatalog {
  /**
   * Returns model options for a given LLM provider.
   */
  getLlmModelsForProvider(providerId?: string): ModelOption[] {
    const provider = SUPPORTED_LLM_PROVIDERS.find((p) => p.id === (providerId || 'openai'));
    return provider ? provider.models : SUPPORTED_LLM_PROVIDERS[0].models;
  }

  /**
   * Returns TTS models for a given TTS provider.
   */
  getTtsModelsForProvider(providerId?: string): ModelOption[] {
    const provider = SUPPORTED_TTS_PROVIDERS.find((p) => p.id === (providerId || 'elevenlabs'));
    return provider ? provider.models : SUPPORTED_TTS_PROVIDERS[0].models;
  }

  /**
   * Returns voices for a given TTS provider, limited to one model where voices are model-specific.
   */
  getVoicesForProvider(providerId?: string, modelId?: string): VoiceOption[] {
    const provider = SUPPORTED_TTS_PROVIDERS.find((p) => p.id === (providerId || 'elevenlabs'));
    const voices = provider ? provider.voices : SUPPORTED_TTS_PROVIDERS[0].voices;
    return modelId ? voices.filter((v) => !v.model || v.model === modelId) : voices;
  }

  /**
   * Replaces a retired Sarvam model or voice (e.g. bulbul:v1, arvind) with a current one,
   * keeping the speaker's gender. Valid choices are returned unchanged.
   */
  resolveSarvamVoice(modelId?: string, voiceId?: string): { model: string; voice: VoiceOption } {
    const models = this.getTtsModelsForProvider('sarvam');
    const model = models.some((m) => m.id === modelId) ? (modelId as string) : models[0].id;
    const voices = this.getVoicesForProvider('sarvam', model);
    const exact = voices.find((v) => v.id === voiceId);
    if (exact) return { model, voice: exact };

    const male = ['manoj', 'arvind'].includes(String(voiceId).toLowerCase())
      || this.getVoicesForProvider('sarvam').some((v) => v.id === voiceId && v.gender === 'male');
    const preferred = model === 'bulbul:v3'
      ? (male ? 'shubh' : 'priya')
      : (male ? 'shubh_hi_customer' : 'aparna_hi_customer');
    return { model, voice: voices.find((v) => v.id === preferred) || voices[0] };
  }

  /**
   * Returns STT models for a given STT provider.
   */
  getSttModelsForProvider(providerId?: string): ModelOption[] {
    const provider = SUPPORTED_STT_PROVIDERS.find((p) => p.id === (providerId || 'deepgram'));
    return provider ? provider.models : SUPPORTED_STT_PROVIDERS[0].models;
  }
}

export const providerCatalog = new ProviderCatalog();
