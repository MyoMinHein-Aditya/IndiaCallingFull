import { SUPPORTED_LANGUAGES, SUPPORTED_TTS_PROVIDERS, providerCatalog } from '@/lib/services/providerCatalog';
import { voiceRegistry } from '@/lib/services/voiceRegistry';

/** Human label for a stored voice id, looked up in the provider catalog first. */
export function voiceLabel(provider?: string | null, voiceId?: string | null): string {
  const p = provider || 'elevenlabs';
  if (voiceId) {
    const match = providerCatalog.getVoicesForProvider(p).find((v) => v.id === voiceId);
    if (match) return match.name;
  }
  if (p === 'elevenlabs') return voiceRegistry.resolveApprovedVoice(voiceId).displayName;
  return voiceId || 'Default voice';
}

export function ttsProviderName(provider?: string | null): string {
  const p = SUPPORTED_TTS_PROVIDERS.find((x) => x.id === provider);
  return p?.name || provider || 'ElevenLabs';
}

/** "Hindi" for "hi-IN"; falls back to the raw code. */
export function languageLabel(code?: string | null): string {
  if (!code) return 'Hindi';
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code);
  return lang ? lang.name : code;
}

/**
 * The agents PUT endpoint persists the active flag inside canonical_config
 * (the is_active column is only written on create), so read it from there first.
 */
export function effectiveIsActive(agent: { is_active?: boolean | null; canonical_config?: any }): boolean {
  const c = agent?.canonical_config?.isActive;
  if (typeof c === 'boolean') return c;
  return agent?.is_active !== false;
}

export function syncStatusMeta(status?: string | null): {
  label: string;
  variant: 'success' | 'error' | 'warning' | 'neutral';
} {
  switch ((status || '').toUpperCase()) {
    case 'SYNCED':
      return { label: 'Synced to voice engine', variant: 'success' };
    case 'FAILED':
      return { label: 'Sync failed', variant: 'error' };
    case 'OUT_OF_SYNC':
      return { label: 'Out of sync', variant: 'warning' };
    case 'PENDING':
    case 'PENDING_SYNC':
      return { label: 'Sync pending', variant: 'warning' };
    default:
      return { label: 'Not synced', variant: 'neutral' };
  }
}

export function formatRelative(iso?: string | null): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const diff = Date.now() - t;
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} h ago`;
  const d = Math.round(hr / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
