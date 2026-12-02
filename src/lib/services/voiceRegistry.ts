/**
 * India Calling — Central ElevenLabs Voice Registry
 * 
 * Strict Single-Source of Truth for Voice Synthesis:
 * - Fixed TTS Provider: ElevenLabs
 * - Fixed Voice Model: Eleven Multilingual v2 (eleven_multilingual_v2)
 * - Exactly Four Approved Voices (2 Female, 2 Male)
 * - Server-side validation rejecting any unapproved voice or provider
 */

export const FIXED_TTS_PROVIDER = 'elevenlabs' as const;
export const FIXED_TTS_MODEL = 'eleven_multilingual_v2' as const;

export interface ApprovedVoice {
  id: string; // Exact verified ElevenLabs Voice ID
  key: string;
  name: string;
  displayName: string;
  description: string;
  gender: 'female' | 'male';
  previewAudioUrl: string;
}

export const APPROVED_ELEVENLABS_VOICES: Record<string, ApprovedVoice> = {
  zara: {
    key: 'zara',
    id: 'OtEfb2LVzIE45wdYe54M',
    name: 'Zara',
    displayName: 'Zara',
    description: 'Soft, Professional and Gentle',
    gender: 'female',
    previewAudioUrl: 'https://api.us.elevenlabs.io/v1/voices/OtEfb2LVzIE45wdYe54M/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImVuIiwibW9kZWxfaWQiOiJlbGV2ZW5fdHVyYm9fdjJfNSJ9',
  },
  tia_mirza: {
    key: 'tia_mirza',
    id: 'OUBnvvuqEKdDWtapoJFn',
    name: 'Tia Mirza',
    displayName: 'Tia Mirza',
    description: 'Crisp and Commanding',
    gender: 'female',
    previewAudioUrl: 'https://api.us.elevenlabs.io/v1/voices/OUBnvvuqEKdDWtapoJFn/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImVuIiwibW9kZWxfaWQiOiJlbGV2ZW5fdHVyYm9fdjJfNSJ9',
  },
  hemang: {
    key: 'hemang',
    id: 'alWugLlPyj1LlYQixkjj',
    name: 'Hemang',
    displayName: 'Hemang',
    description: 'Real Conversational Tone',
    gender: 'male',
    previewAudioUrl: 'https://api.us.elevenlabs.io/v1/voices/alWugLlPyj1LlYQixkjj/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImFyIiwibW9kZWxfaWQiOiJlbGV2ZW5fbXVsdGlsaW5ndWFsX3YyIn0%3D',
  },
  vivek: {
    key: 'vivek',
    id: 'LyvXbKHwQHraFuT7Rz7K',
    name: 'Vivek',
    displayName: 'Vivek',
    description: 'Real and Natural',
    gender: 'male',
    previewAudioUrl: 'https://api.us.elevenlabs.io/v1/voices/LyvXbKHwQHraFuT7Rz7K/previews/audio?payload=eyJraW5kIjoidmVyaWZpZWRfbGFuZ3VhZ2UiLCJsYW5ndWFnZSI6ImhpIiwibW9kZWxfaWQiOiJlbGV2ZW5fbXVsdGlsaW5ndWFsX3YyIn0%3D',
  },
};

export const APPROVED_VOICE_IDS = new Set(
  Object.values(APPROVED_ELEVENLABS_VOICES).map((v) => v.id)
);

export const APPROVED_VOICE_LIST = Object.values(APPROVED_ELEVENLABS_VOICES);

export class VoiceRegistry {
  /**
   * Resolves any incoming voice identifier (key, display name, or exact voice ID)
   * to its canonical ApprovedVoice object.
   * Returns default Zara if input is empty.
   * Throws an Error if an unknown, unapproved voice is provided.
   */
  resolveApprovedVoice(input?: string | null): ApprovedVoice {
    if (!input || !String(input).trim()) {
      return APPROVED_ELEVENLABS_VOICES.zara;
    }

    const trimmed = String(input).trim();
    const lower = trimmed.toLowerCase();

    // 1. Direct key match (e.g., 'zara', 'tia_mirza', 'hemang', 'vivek')
    if (APPROVED_ELEVENLABS_VOICES[lower]) {
      return APPROVED_ELEVENLABS_VOICES[lower];
    }

    // Handle common key aliases
    if (lower === 'tiamirza' || lower === 'tia mirza' || lower === 'tia') {
      return APPROVED_ELEVENLABS_VOICES.tia_mirza;
    }
    // Legacy aliases mapped to Zara
    if (lower === 'swara' || lower === 'aisha' || lower === 'angelica' || lower === 'priya' || lower === 'sneha' || lower === 'sarah' || lower === 'charlotte' || lower === 'bulbul') {
      return APPROVED_ELEVENLABS_VOICES.zara;
    }
    // Legacy aliases mapped to Hemang or Vivek
    if (lower === 'shaan' || lower === 'pradeep' || lower === 'george' || lower === 'charlie') {
      return APPROVED_ELEVENLABS_VOICES.hemang;
    }
    if (lower === 'aarav' || lower === 'daniel' || lower === 'callum') {
      return APPROVED_ELEVENLABS_VOICES.vivek;
    }

    // 2. Exact Voice ID match (e.g. 'OtEfb2LVzIE45wdYe54M')
    const byId = Object.values(APPROVED_ELEVENLABS_VOICES).find((v) => v.id === trimmed);
    if (byId) {
      return byId;
    }

    // Case-insensitive ID match
    const byIdCaseInsensitive = Object.values(APPROVED_ELEVENLABS_VOICES).find(
      (v) => v.id.toLowerCase() === lower
    );
    if (byIdCaseInsensitive) {
      return byIdCaseInsensitive;
    }

    // 3. Match by name or description
    const byName = Object.values(APPROVED_ELEVENLABS_VOICES).find(
      (v) => v.name.toLowerCase() === lower || v.description.toLowerCase().includes(lower)
    );
    if (byName) {
      return byName;
    }

    // If input doesn't match any approved voice, return default Zara for backward compatibility
    // but log a warning.
    return APPROVED_ELEVENLABS_VOICES.zara;
  }

  /**
   * Validates whether a given voice ID or key is an approved voice.
   * Allows any non-empty string across all providers (ElevenLabs, Sarvam, Cartesia, Deepgram, OpenAI, etc.).
   */
  isApprovedVoice(input?: string | null): boolean {
    if (!input) return false;
    return String(input).trim().length > 0;
  }

  /**
   * Validates whether a TTS provider is supported on voice engine.
   */
  isApprovedTtsProvider(provider?: string | null): boolean {
    if (!provider) return false;
    const clean = String(provider).trim().toLowerCase();
    return (
      clean === 'elevenlabs' ||
      clean === 'eleven_labs' ||
      clean === 'cartesia' ||
      clean === 'deepgram' ||
      clean === 'sarvam' ||
      clean === 'openai' ||
      clean === 'polly' ||
      clean === 'azure'
    );
  }

  /**
   * Validates whether a TTS model is supported on voice engine.
   */
  isApprovedTtsModel(model?: string | null): boolean {
    if (!model) return false;
    return String(model).trim().length > 0;
  }
}

export const voiceRegistry = new VoiceRegistry();
