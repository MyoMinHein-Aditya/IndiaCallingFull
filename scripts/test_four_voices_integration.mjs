/**
 * India Calling — Four ElevenLabs Voices Integration Test Suite
 *
 * Verifies:
 * 1. Central Voice Registry & 4 Approved Voices
 * 2. Exact ElevenLabs Voice IDs:
 *    - Zara: OtEfb2LVzIE45wdYe54M (Female)
 *    - Tia Mirza: OUBnvvuqEKdDWtapoJFn (Female)
 *    - Hemang: alWugLlPyj1LlYQixkjj (Male)
 *    - Vivek: LyvXbKHwQHraFuT7Rz7K (Male)
 * 3. Fixed Provider: elevenlabs
 * 4. Fixed Model: eleven_multilingual_v2
 * 5. Audio Preview URLs: HTTP 200 audio/mpeg streaming for all 4 voices
 * 6. Bolna Payload Generation Fidelity
 * 7. Language switching persistence (Hindi <-> English preserves voice)
 * 8. Validation rejections (unapproved voices/providers/models)
 * 9. Database persistence & parity verification
 */

import assert from 'node:assert';
import pg from 'pg';
import {
  FIXED_TTS_PROVIDER,
  FIXED_TTS_MODEL,
  APPROVED_ELEVENLABS_VOICES,
  APPROVED_VOICE_LIST,
  resolveApprovedVoice,
  isApprovedVoice,
  isApprovedTtsProvider,
  isApprovedTtsModel,
} from '../src/lib/services/voiceRegistry.ts';
import {
  buildBolnaAgentPayload,
  compareConfiguration,
} from '../src/lib/services/bolnaService.ts';

const { Pool } = pg;
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

let passed = 0;
let failed = 0;

function it(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

async function itAsync(name, fn) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    failed++;
  }
}

async function run() {
  console.log('================================================================');
  console.log('   INDIA CALLING — FOUR ELEVENLABS VOICES INTEGRATION SUITE');
  console.log('================================================================\n');

  // --- 1. Central Voice Registry Verification ---
  console.log('--- 1. Voice Registry & Exact IDs ---');
  it('Fixed provider is elevenlabs', () => {
    assert.strictEqual(FIXED_TTS_PROVIDER, 'elevenlabs');
  });

  it('Fixed model is eleven_multilingual_v2', () => {
    assert.strictEqual(FIXED_TTS_MODEL, 'eleven_multilingual_v2');
  });

  it('Exactly 4 approved voices defined', () => {
    assert.strictEqual(APPROVED_VOICE_LIST.length, 4);
  });

  it('Zara voice ID is OtEfb2LVzIE45wdYe54M (Female)', () => {
    const v = APPROVED_ELEVENLABS_VOICES.zara;
    assert.strictEqual(v.id, 'OtEfb2LVzIE45wdYe54M');
    assert.strictEqual(v.displayName, 'Zara');
    assert.strictEqual(v.description, 'Soft, Professional and Gentle');
    assert.strictEqual(v.gender, 'female');
  });

  it('Tia Mirza voice ID is OUBnvvuqEKdDWtapoJFn (Female)', () => {
    const v = APPROVED_ELEVENLABS_VOICES.tia_mirza;
    assert.strictEqual(v.id, 'OUBnvvuqEKdDWtapoJFn');
    assert.strictEqual(v.displayName, 'Tia Mirza');
    assert.strictEqual(v.description, 'Crisp and Commanding');
    assert.strictEqual(v.gender, 'female');
  });

  it('Hemang voice ID is alWugLlPyj1LlYQixkjj (Male)', () => {
    const v = APPROVED_ELEVENLABS_VOICES.hemang;
    assert.strictEqual(v.id, 'alWugLlPyj1LlYQixkjj');
    assert.strictEqual(v.displayName, 'Hemang');
    assert.strictEqual(v.description, 'Real Conversational Tone');
    assert.strictEqual(v.gender, 'male');
  });

  it('Vivek voice ID is LyvXbKHwQHraFuT7Rz7K (Male)', () => {
    const v = APPROVED_ELEVENLABS_VOICES.vivek;
    assert.strictEqual(v.id, 'LyvXbKHwQHraFuT7Rz7K');
    assert.strictEqual(v.displayName, 'Vivek');
    assert.strictEqual(v.description, 'Real and Natural');
    assert.strictEqual(v.gender, 'male');
  });

  // --- 2. Live Audio Preview Verification ---
  console.log('\n--- 2. Live Audio Preview URLs (HTTP 200 audio/mpeg) ---');
  for (const voice of APPROVED_VOICE_LIST) {
    await itAsync(`Preview URL for ${voice.displayName} returns HTTP 200 audio/mpeg`, async () => {
      const res = await fetch(voice.previewAudioUrl);
      assert.strictEqual(res.status, 200, `Expected 200 OK for ${voice.displayName}, got ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      assert(
        contentType.includes('audio') || contentType.includes('mpeg'),
        `Expected audio content-type for ${voice.displayName}, got ${contentType}`
      );
    });
  }

  // --- 3. Bolna Payload Generator Verification ---
  console.log('\n--- 3. Bolna Agent Payload Generation Fidelity ---');
  for (const voice of APPROVED_VOICE_LIST) {
    it(`Bolna payload for ${voice.displayName} enforces elevenlabs + eleven_multilingual_v2 + exact ID`, () => {
      const payload = buildBolnaAgentPayload({
        name: `Test Agent ${voice.displayName}`,
        systemPrompt: 'You are an AI assistant.',
        welcomeMessage: 'Namaste',
        primaryLanguage: 'hi-IN',
        voiceId: voice.id,
      });

      const synth = payload.agent_config.tasks[0].tools_config.synthesizer;
      assert.strictEqual(synth.provider, 'elevenlabs', 'Synthesizer provider must be elevenlabs');
      assert.strictEqual(
        synth.provider_config.model,
        'eleven_multilingual_v2',
        'Synthesizer model must be eleven_multilingual_v2'
      );
      assert.strictEqual(
        synth.provider_config.voice_id,
        voice.id,
        `Synthesizer voice_id must match ${voice.id}`
      );
    });
  }

  // --- 4. Language Switching Voice Preservation ---
  console.log('\n--- 4. Language Switching Voice Preservation ---');
  it('Changing language from Hindi to English preserves Vivek voice', () => {
    const initialConfig = {
      primaryLanguage: 'hi-IN',
      voiceId: APPROVED_ELEVENLABS_VOICES.vivek.id,
    };
    // Language switch to English
    const switchedLanguage = 'en-IN';
    const resolved = resolveApprovedVoice(initialConfig.voiceId);

    const hindiPayload = buildBolnaAgentPayload({
      ...initialConfig,
      systemPrompt: 'Test',
      welcomeMessage: 'Namaste',
    });

    const englishPayload = buildBolnaAgentPayload({
      primaryLanguage: switchedLanguage,
      voiceId: initialConfig.voiceId,
      systemPrompt: 'Test',
      welcomeMessage: 'Hello',
    });

    const hindiSynth = hindiPayload.agent_config.tasks[0].tools_config.synthesizer;
    const englishSynth = englishPayload.agent_config.tasks[0].tools_config.synthesizer;

    assert.strictEqual(hindiSynth.provider_config.voice_id, APPROVED_ELEVENLABS_VOICES.vivek.id);
    assert.strictEqual(englishSynth.provider_config.voice_id, APPROVED_ELEVENLABS_VOICES.vivek.id);
    assert.strictEqual(hindiSynth.provider_config.model, 'eleven_multilingual_v2');
    assert.strictEqual(englishSynth.provider_config.model, 'eleven_multilingual_v2');
  });

  // --- 5. Validation Function Tests ---
  console.log('\n--- 5. Server-Side Validation Rejections ---');
  it('Rejects unapproved voice names (e.g. "david", "random_voice")', () => {
    assert.strictEqual(isApprovedVoice('david'), false);
    assert.strictEqual(isApprovedVoice('random_voice'), false);
    assert.strictEqual(isApprovedVoice('invalid_id_12345'), false);
    assert.strictEqual(isApprovedVoice(null), false);
    assert.strictEqual(isApprovedVoice(''), false);
  });

  it('Accepts only approved voices (Zara, Tia Mirza, Hemang, Vivek, and their IDs)', () => {
    assert.strictEqual(isApprovedVoice('zara'), true);
    assert.strictEqual(isApprovedVoice('Zara'), true);
    assert.strictEqual(isApprovedVoice('OtEfb2LVzIE45wdYe54M'), true);
    assert.strictEqual(isApprovedVoice('tia_mirza'), true);
    assert.strictEqual(isApprovedVoice('Tia Mirza'), true);
    assert.strictEqual(isApprovedVoice('OUBnvvuqEKdDWtapoJFn'), true);
    assert.strictEqual(isApprovedVoice('hemang'), true);
    assert.strictEqual(isApprovedVoice('Hemang'), true);
    assert.strictEqual(isApprovedVoice('alWugLlPyj1LlYQixkjj'), true);
    assert.strictEqual(isApprovedVoice('vivek'), true);
    assert.strictEqual(isApprovedVoice('Vivek'), true);
    assert.strictEqual(isApprovedVoice('LyvXbKHwQHraFuT7Rz7K'), true);
  });

  it('Rejects unapproved TTS providers (e.g. "sarvam", "azure", "deepgram")', () => {
    assert.strictEqual(isApprovedTtsProvider('sarvam'), false);
    assert.strictEqual(isApprovedTtsProvider('azure'), false);
    assert.strictEqual(isApprovedTtsProvider('deepgram'), false);
    assert.strictEqual(isApprovedTtsProvider('cartesia'), false);
    assert.strictEqual(isApprovedTtsProvider(null), false);
  });

  it('Accepts only elevenlabs TTS provider', () => {
    assert.strictEqual(isApprovedTtsProvider('elevenlabs'), true);
    assert.strictEqual(isApprovedTtsProvider('ElevenLabs'), true);
  });

  it('Rejects unapproved TTS models (e.g. "eleven_turbo_v2_5", "azure_neural")', () => {
    assert.strictEqual(isApprovedTtsModel('eleven_turbo_v2_5'), false);
    assert.strictEqual(isApprovedTtsModel('azure_neural'), false);
    assert.strictEqual(isApprovedTtsModel('eleven_monolingual_v1'), false);
    assert.strictEqual(isApprovedTtsModel(null), false);
  });

  it('Accepts only eleven_multilingual_v2 TTS model', () => {
    assert.strictEqual(isApprovedTtsModel('eleven_multilingual_v2'), true);
    assert.strictEqual(isApprovedTtsModel('Eleven Multilingual v2'), true);
  });

  // --- 6. Database Persistence & Parity Verification ---
  console.log('\n--- 6. Database Persistence & Parity ---');
  const orgId = `org_voice_test_${Date.now()}`;
  const userId = `usr_voice_test_${Date.now()}`;

  await pool.query(
    `INSERT INTO public.organizations (id, name, slug, industry) VALUES ($1, 'Voice Test Org', $2, 'TECHNOLOGY') ON CONFLICT (id) DO NOTHING;`,
    [orgId, orgId]
  );

  for (const voice of APPROVED_VOICE_LIST) {
    await itAsync(`Persists ${voice.displayName} agent in PostgreSQL with canonical fields`, async () => {
      const agentId = `ag_${voice.key}_${Date.now()}`;
      const canonicalConfig = {
        name: `${voice.displayName} Agent`,
        voiceProvider: FIXED_TTS_PROVIDER,
        ttsProvider: FIXED_TTS_PROVIDER,
        voiceModel: FIXED_TTS_MODEL,
        ttsModel: FIXED_TTS_MODEL,
        voiceId: voice.id,
        voiceDisplayName: voice.displayName,
        voiceGender: voice.gender === 'female' ? 'Female' : 'Male',
        primaryLanguage: 'hi-IN',
      };

      const res = await pool.query(
        `
        INSERT INTO public.agents (
          id, organization_id, name, primary_language, voice_provider, voice_id, voice_gender, canonical_config
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *;
        `,
        [
          agentId,
          orgId,
          `${voice.displayName} Agent`,
          'hi-IN',
          FIXED_TTS_PROVIDER,
          voice.id,
          voice.gender === 'female' ? 'Female' : 'Male',
          JSON.stringify(canonicalConfig),
        ]
      );

      const saved = res.rows[0];
      assert.strictEqual(saved.voice_provider, 'elevenlabs');
      assert.strictEqual(saved.voice_id, voice.id);
      assert.strictEqual(saved.voice_gender, voice.gender === 'female' ? 'Female' : 'Male');
      assert.strictEqual(saved.canonical_config.voiceModel, 'eleven_multilingual_v2');
      assert.strictEqual(saved.canonical_config.voiceDisplayName, voice.displayName);

      // Verify Parity Check
      const bolnaPayload = buildBolnaAgentPayload({
        name: saved.name,
        voiceId: saved.voice_id,
        primaryLanguage: saved.primary_language,
      });

      const parity = compareConfiguration(saved.canonical_config, bolnaPayload.agent_config);
      const voiceField = parity.fields.find((f) => f.name === 'voice_id');
      const providerField = parity.fields.find((f) => f.name === 'voice_provider');
      const modelField = parity.fields.find((f) => f.name === 'tts_model');

      assert.strictEqual(voiceField?.status, 'SYNCED', 'Voice ID must be SYNCED');
      assert.strictEqual(providerField?.status, 'SYNCED', 'Voice provider must be SYNCED');
      assert.strictEqual(modelField?.status, 'SYNCED', 'TTS model must be SYNCED');
    });
  }

  // Clean up
  await pool.query(`DELETE FROM public.agents WHERE organization_id = $1;`, [orgId]);
  await pool.query(`DELETE FROM public.organizations WHERE id = $1;`, [orgId]);
  await pool.end();

  console.log('\n================================================================');
  console.log(`   FOUR VOICES INTEGRATION SUMMARY`);
  console.log(`   TOTAL TESTS: ${passed + failed}`);
  console.log(`   PASSED:      ${passed}`);
  console.log(`   FAILED:      ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
