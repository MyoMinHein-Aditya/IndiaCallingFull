import React from 'react';
import { SUPPORTED_LLM_PROVIDERS } from '@/lib/services/providerCatalog';
import { APPROVED_VOICE_LIST } from '@/lib/services/voiceRegistry';
import { Row, ScreenFrame } from './screenParts';

const MODELS = SUPPORTED_LLM_PROVIDERS[0]?.models ?? [];
const MODEL_NAME = (MODELS.find((model) => model.recommended) ?? MODELS[0])?.name ?? '';
const VOICE_NAME = APPROVED_VOICE_LIST[0]?.name ?? 'Zara';

export function AgentScreen() {
  return (
    <ScreenFrame title="Agent: Admissions follow-up">
      <dl>
        <Row label="Languages" value="Hindi, English" />
        <Row label="Voice" value={VOICE_NAME} />
        <Row label="Model" value={MODEL_NAME} />
        <Row label="Direction" value="Outbound" />
      </dl>
    </ScreenFrame>
  );
}
