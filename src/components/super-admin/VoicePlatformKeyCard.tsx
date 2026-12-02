'use client';

import React, { useEffect, useState } from 'react';
import { Bot, KeyRound } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  FormField,
  Input,
} from '@/components/ui';

/**
 * Platform-wide voice provider (Voice engine) API key. Only super admins can change it:
 * POST /api/settings/integrations/bolna is guarded by requireSuperAdminSession.
 */
export function VoicePlatformKeyCard() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [maskedKey, setMaskedKey] = useState('');
  const [editing, setEditing] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = async () => {
    try {
      const res = await fetch('/api/settings/integrations/bolna');
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfigured(Boolean(data.isConfigured));
        setMaskedKey(data.maskedKey || '');
      } else {
        setMessage({ type: 'error', text: data.error || 'The voice platform status could not be loaded.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'The voice platform status could not be loaded.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/settings/integrations/bolna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: newKey.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || 'The key could not be saved.');
      }
      setMessage({ type: 'success', text: data.message || 'Key saved.' });
      if (data.maskedKey) setMaskedKey(data.maskedKey);
      setConfigured(true);
      setNewKey('');
      setEditing(false);
      load();
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'The key could not be saved.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex-col sm:flex-row">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
            Voice platform key
          </CardTitle>
          <CardDescription>
            The voice engine API key used for every workspace&apos;s calls. Workspace users see its status only.
          </CardDescription>
        </div>
        {loading ? (
          <Badge variant="neutral">Checking</Badge>
        ) : configured ? (
          <Badge variant="success" dot>
            Connected
          </Badge>
        ) : (
          <Badge variant="warning" dot>
            Not connected
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-[#6E6556]">Current key</div>
            <div className="font-mono text-xs text-[#17150F] truncate mt-0.5">
              {loading ? 'Loading...' : maskedKey || 'Not set'}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<KeyRound className="w-3.5 h-3.5" aria-hidden="true" />}
            onClick={() => {
              setEditing((v) => !v);
              setMessage(null);
            }}
          >
            {editing ? 'Cancel' : 'Replace key'}
          </Button>
        </div>

        {editing && (
          <form onSubmit={save} className="space-y-3 max-w-lg">
            <FormField
              label="New API key"
              required
              hint="The key is checked with the provider before it is saved. Changing it affects calls for every workspace."
            >
              <Input
                type="password"
                autoComplete="off"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                className="font-mono"
                required
              />
            </FormField>
            <Button type="submit" variant="primary" size="sm" loading={saving} disabled={!newKey.trim()}>
              {saving ? 'Verifying...' : 'Verify and save'}
            </Button>
          </form>
        )}

        {message && (
          <p
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`text-sm ${message.type === 'error' ? 'text-[#A61F1F]' : 'text-[#138A4B]'}`}
          >
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default VoicePlatformKeyCard;
