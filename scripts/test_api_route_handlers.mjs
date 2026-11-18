import assert from 'node:assert';
import { NextRequest } from 'next/server';
import { POST } from '../src/app/api/agents/route.ts';
import { signSessionToken } from '../src/lib/auth/session.ts';
import pg from 'pg';
import crypto from 'node:crypto';

const { Pool } = pg;
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_12345';

function createMockRequest(url, method, body, token) {
  const req = new NextRequest(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      cookie: `auth_token=${token}`,
    },
    body: JSON.stringify(body),
  });
  return req;
}

async function testValidation() {
  console.log('--- Testing API Route HTTP 400 Validations ---');

  const orgId = crypto.randomUUID();
  const userId = crypto.randomUUID();

  await pool.query(
    `INSERT INTO public.organizations (id, name, slug, industry) VALUES ($1, 'Val Org', $2, 'TECHNOLOGY') ON CONFLICT (id) DO NOTHING;`,
    [orgId, orgId]
  );
  await pool.query(
    `INSERT INTO public.users (id, email, full_name, password_hash) VALUES ($1, $2, 'Val User', 'hash') ON CONFLICT (id) DO NOTHING;`,
    [userId, `${userId}@val.com`]
  );
  await pool.query(
    `INSERT INTO public.organization_members (organization_id, user_id, role) VALUES ($1, $2, 'ORGANIZATION_OWNER') ON CONFLICT DO NOTHING;`,
    [orgId, userId]
  );

  const token = signSessionToken({
    userId,
    organizationId: orgId,
    role: 'ORGANIZATION_OWNER',
  });

  try {
    // Test 1: Unapproved Voice ID
    {
      const req = createMockRequest('http://localhost:3000/api/agents', 'POST', {
        name: 'Test Unapproved Voice',
        voiceId: 'unapproved_voice_123',
      }, token);
      const res = await POST(req);
      const json = await res.json();
      console.log('Unapproved Voice Status:', res.status, json);
      assert.strictEqual(res.status, 400);
      assert.strictEqual(json.error, 'Invalid voice. Allowed voices are Zara, Tia Mirza, Hemang, and Vivek.');
      console.log('  [PASS] Rejects unapproved voice with HTTP 400');
    }

    // Test 2: Unapproved TTS Provider
    {
      const req = createMockRequest('http://localhost:3000/api/agents', 'POST', {
        name: 'Test Unapproved Provider',
        voiceProvider: 'sarvam',
        voiceId: 'zara',
      }, token);
      const res = await POST(req);
      const json = await res.json();
      console.log('Unapproved Provider Status:', res.status, json);
      assert.strictEqual(res.status, 400);
      assert.strictEqual(json.error, 'Invalid TTS provider. Only ElevenLabs is supported.');
      console.log('  [PASS] Rejects unapproved provider with HTTP 400');
    }

    // Test 3: Unapproved TTS Model
    {
      const req = createMockRequest('http://localhost:3000/api/agents', 'POST', {
        name: 'Test Unapproved Model',
        voiceProvider: 'elevenlabs',
        ttsModel: 'eleven_turbo_v2_5',
        voiceId: 'zara',
      }, token);
      const res = await POST(req);
      const json = await res.json();
      console.log('Unapproved Model Status:', res.status, json);
      assert.strictEqual(res.status, 400);
      assert.strictEqual(
        json.error,
        'Invalid TTS model. Only Eleven Multilingual v2 (eleven_multilingual_v2) is supported.'
      );
      console.log('  [PASS] Rejects unapproved model with HTTP 400');
    }

    console.log('\n--- All API Validation Tests Passed Successfully! ---');
  } finally {
    await pool.query(`DELETE FROM public.organization_members WHERE organization_id = $1;`, [orgId]);
    await pool.query(`DELETE FROM public.users WHERE id = $1;`, [userId]);
    await pool.query(`DELETE FROM public.organizations WHERE id = $1;`, [orgId]);
    await pool.end();
  }
}

testValidation().catch((err) => {
  console.error('Validation test error:', err);
  process.exit(1);
});
