const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
const dbUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000,
});

const statements = [
  // 1. AI Conversations
  `CREATE TABLE IF NOT EXISTS public.ai_conversations (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'AI Conversation',
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED', 'DELETED')),
    context JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
  );`,
  `CREATE INDEX IF NOT EXISTS idx_ai_conversations_org ON public.ai_conversations(organization_id, user_id, updated_at DESC);`,

  // 2. AI Messages
  `CREATE TABLE IF NOT EXISTS public.ai_messages (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    conversation_id VARCHAR(100) NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('system', 'user', 'assistant', 'tool')),
    content TEXT NOT NULL,
    tool_calls JSONB DEFAULT '[]'::jsonb,
    tool_call_id VARCHAR(100),
    name VARCHAR(100),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
  );`,
  `CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages(conversation_id, created_at ASC);`,
  `CREATE INDEX IF NOT EXISTS idx_ai_messages_org ON public.ai_messages(organization_id);`,

  // 3. AI Pending Actions
  `CREATE TABLE IF NOT EXISTS public.ai_pending_actions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    conversation_id VARCHAR(100) NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    tool_name VARCHAR(100) NOT NULL,
    tool_params JSONB NOT NULL DEFAULT '{}'::jsonb,
    preview_summary TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'EXECUTED', 'FAILED')),
    idempotency_key VARCHAR(100) UNIQUE,
    execution_result JSONB,
    error_message TEXT,
    executed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
  );`,
  `CREATE INDEX IF NOT EXISTS idx_ai_pending_actions_org ON public.ai_pending_actions(organization_id, status);`,
  `CREATE INDEX IF NOT EXISTS idx_ai_pending_actions_conv ON public.ai_pending_actions(conversation_id);`,
];

async function main() {
  console.log('Creating AI Manager tables in Supabase...');
  for (let i = 0; i < statements.length; i++) {
    const s = statements[i];
    try {
      await pool.query(s);
      console.log(`[${i + 1}/${statements.length}] OK`);
    } catch (err) {
      console.error(`[${i + 1}/${statements.length}] FAIL:`, err.message);
    }
  }
  await pool.end();
  console.log('AI Manager tables creation complete.');
}

main();
