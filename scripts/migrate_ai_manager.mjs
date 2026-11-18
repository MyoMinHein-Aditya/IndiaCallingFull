import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/indiacalling_v2',
});

export async function migrateAiManager(clientOrPool = pool) {
  const isPool = typeof clientOrPool.connect === 'function' && !clientOrPool.query;
  const client = isPool ? await clientOrPool.connect() : clientOrPool;

  try {
    console.log('Starting AI Manager Tables Migration...');
    await client.query('BEGIN');

    // 1. AI Conversations Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.ai_conversations (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL DEFAULT 'AI Conversation',
        status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED', 'DELETED')),
        context JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
    `);

    // 2. AI Messages Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.ai_messages (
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
      );
    `);

    // 3. AI Pending Actions & Approvals Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.ai_pending_actions (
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
      );
    `);

    // 4. Create Indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_ai_conversations_org ON public.ai_conversations(organization_id, user_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages(conversation_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_ai_messages_org ON public.ai_messages(organization_id);
      CREATE INDEX IF NOT EXISTS idx_ai_pending_actions_org ON public.ai_pending_actions(organization_id, status);
      CREATE INDEX IF NOT EXISTS idx_ai_pending_actions_conv ON public.ai_pending_actions(conversation_id);
    `);

    await client.query('COMMIT');
    console.log('AI Manager Tables Migration completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('AI Manager Tables Migration failed:', err);
    throw err;
  } finally {
    if (isPool) client.release();
  }
}

if (process.argv[1]?.endsWith('migrate_ai_manager.mjs')) {
  migrateAiManager()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
