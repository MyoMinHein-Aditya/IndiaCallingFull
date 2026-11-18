import { NextResponse } from 'next/server';
import {
  FIXED_TTS_PROVIDER,
  FIXED_TTS_MODEL,
  APPROVED_VOICE_LIST,
  APPROVED_ELEVENLABS_VOICES,
} from '@/lib/services/voiceRegistry';

export async function GET() {
  return NextResponse.json({
    success: true,
    provider: FIXED_TTS_PROVIDER,
    providerDisplayName: 'ElevenLabs',
    model: FIXED_TTS_MODEL,
    modelDisplayName: 'Eleven Multilingual v2',
    voices: APPROVED_VOICE_LIST,
    voicesByKey: APPROVED_ELEVENLABS_VOICES,
  });
}
