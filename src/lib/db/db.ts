import { Pool, QueryResult, QueryResultRow } from 'pg';

const rawConnectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.SUPABASE_DB_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

const connectionString = rawConnectionString.trim().replace(/^["']|["']$/g, '');

const isLocal =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1') ||
  connectionString.includes('sslmode=disable');

// Singleton pool pattern for Next.js hot reload, multi-route imports, and serverless container reuse
const globalForDb = globalThis as unknown as {
  __dbPool?: Pool;
  __dbSchemaEnsured?: boolean;
  __dbSchemaPromise?: Promise<void>;
};

function createDatabasePool(): Pool {
  // Pool max configuration: Default 20 for development & production to support concurrent dashboard analytics
  const poolMax = process.env.DB_POOL_MAX
    ? parseInt(process.env.DB_POOL_MAX, 10)
    : 20;

  const p = new Pool({
    connectionString,
    max: poolMax,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    // Enable TCP keep-alive to drop stale connections cleanly
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  // Attach error listener exactly once per pool instance to prevent unhandled background errors
  p.on('error', (err) => {
    console.error('[pg-pool] Unexpected background client error:', err.message);
  });

  return p;
}

export const pool: Pool = globalForDb.__dbPool || createDatabasePool();
globalForDb.__dbPool = pool;

/**
 * Returns connection parameters safely without leaking sensitive passwords or tokens.
 */
export function getSafeConnectionInfo(): {
  host: string;
  port: string;
  database: string;
  user: string;
  ssl: boolean;
  poolMax: number;
} {
  const poolMax = process.env.DB_POOL_MAX
    ? parseInt(process.env.DB_POOL_MAX, 10)
    : 20;

  try {
    const u = new URL(connectionString);
    return {
      host: u.hostname || 'localhost',
      port: u.port || '5432',
      database: u.pathname.replace(/^\//, '') || 'indiacalling_v2',
      user: u.username ? '***' : '',
      ssl: !isLocal,
      poolMax,
    };
  } catch {
    return {
      host: 'localhost',
      port: '5432',
      database: 'indiacalling_v2',
      user: '***',
      ssl: false,
      poolMax,
    };
  }
}

/**
 * Checks PostgreSQL health independently of Redis or external services.
 */
export async function checkDatabaseHealth(): Promise<{
  status: 'healthy' | 'degraded' | 'offline';
  latencyMs: number;
  pool: {
    total: number;
    idle: number;
    waiting: number;
  };
  connection: ReturnType<typeof getSafeConnectionInfo>;
  error?: string;
}> {
  const start = Date.now();
  const connInfo = getSafeConnectionInfo();

  try {
    const res = await pool.query('SELECT 1 AS healthy;');
    const latencyMs = Date.now() - start;

    if (res.rows?.[0]?.healthy === 1) {
      return {
        status: latencyMs > 2000 ? 'degraded' : 'healthy',
        latencyMs,
        pool: {
          total: pool.totalCount,
          idle: pool.idleCount,
          waiting: pool.waitingCount,
        },
        connection: connInfo,
      };
    }

    return {
      status: 'degraded',
      latencyMs,
      pool: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount,
      },
      connection: connInfo,
      error: 'Unexpected query response from database',
    };
  } catch (err: any) {
    return {
      status: 'offline',
      latencyMs: Date.now() - start,
      pool: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount,
      },
      connection: connInfo,
      error: err.message || 'Database connection error',
    };
  }
}

// Self-healing schema validation with concurrent deduplication and fast check
async function ensureSchemaOnce(): Promise<void> {
  if (globalForDb.__dbSchemaEnsured) return;

  if (globalForDb.__dbSchemaPromise) {
    return globalForDb.__dbSchemaPromise;
  }

  globalForDb.__dbSchemaPromise = (async () => {
    try {
      // Fast check: Verify core schema AND latest incremental columns (hangup_lifecycle, scoring config version) exist
      const checkRes = await pool.query(`
        SELECT 
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'agent_versions') AS has_av,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'call_records' AND column_name = 'hangup_lifecycle') AS has_hl,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organization_lead_scoring_configs' AND column_name = 'version') AS has_lsc,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'leads' AND column_name = 'score') AS has_lead_score;
      `);

      const row = checkRes.rows[0];
      if (row?.has_av && row?.has_hl && row?.has_lsc && row?.has_lead_score) {
        globalForDb.__dbSchemaEnsured = true;
        return;
      }

      // 1. Core Guaranteed Self-Healing DDL (Executed on first boot when tables missing)
      const coreGuaranteedDdl = [
        `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;`,
        `CREATE TABLE IF NOT EXISTS public.platform_admins (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          role VARCHAR(50) DEFAULT 'SUPER_ADMIN',
          created_at TIMESTAMPTZ DEFAULT NOW()
        );`,
        `CREATE TABLE IF NOT EXISTS public.super_admin_audit_logs (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          actor_user_id VARCHAR(100) NOT NULL,
          action VARCHAR(100) NOT NULL,
          target_organization_id VARCHAR(100),
          reason TEXT,
          metadata JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_by VARCHAR(100);`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMPTZ;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_by VARCHAR(100);`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_by VARCHAR(100);`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivation_reason TEXT;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deletion_reason TEXT;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS calling_suspended BOOLEAN DEFAULT FALSE;`,
        `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspension_reason TEXT;`,
        `CREATE TABLE IF NOT EXISTS public.organization_lead_scoring_configs (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
          hot_threshold INT NOT NULL DEFAULT 70,
          warm_threshold INT NOT NULL DEFAULT 40,
          cold_threshold INT NOT NULL DEFAULT 10,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          UNIQUE(organization_id)
        );`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS score INT DEFAULT 0;`,
        `ALTER TABLE public.organization_lead_scoring_configs ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;`,
        `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS hangup_lifecycle VARCHAR(50);`,
      ];

      for (const stmt of coreGuaranteedDdl) {
        try {
          await pool.query(stmt);
        } catch {
          // safe skip
        }
      }


      // Run incremental schema migrations idempotently
      const incrementalMigrations = [
        `CREATE TABLE IF NOT EXISTS public.projects (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_enabled BOOLEAN DEFAULT FALSE;`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_destination_type VARCHAR(20) DEFAULT 'PHONE';`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_destination VARCHAR(255);`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_prompt TEXT;`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_pre_tool_message TEXT;`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_sync_status VARCHAR(50) DEFAULT 'DISABLED';`,
        `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);`,
        `ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS billable_duration_seconds INT;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS billable_minutes INT;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS actual_duration_seconds INT;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS call_started_at TIMESTAMPTZ;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS call_ended_at TIMESTAMPTZ;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS dispatch_accepted_at TIMESTAMPTZ;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS transcript_received_at TIMESTAMPTZ;`,
        `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS transcript_status VARCHAR(50);`,
        `DO $$ BEGIN
          ALTER TABLE public.call_records DROP CONSTRAINT IF EXISTS call_records_sync_status_check;
          ALTER TABLE public.call_records ADD CONSTRAINT call_records_sync_status_check CHECK (sync_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'SYNCED'));
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;`,
        `DO $$ BEGIN
          ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_status_check;
          ALTER TABLE public.leads ADD CONSTRAINT leads_status_check CHECK (status IN ('NEW', 'QUEUED', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'HANDOFF', 'WON', 'LOST', 'NOT_INTERESTED', 'NEEDS_REVIEW', 'DNC'));
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;`,
        `CREATE TABLE IF NOT EXISTS public.demo_invoices (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          invoice_number VARCHAR(100) NOT NULL UNIQUE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          billing_period_start TIMESTAMPTZ,
          billing_period_end TIMESTAMPTZ,
          period_start TIMESTAMPTZ,
          period_end TIMESTAMPTZ,
          total_calls INT DEFAULT 0,
          call_count INT DEFAULT 0,
          billable_minutes INT NOT NULL DEFAULT 0,
          subtotal_inr NUMERIC(12, 2) DEFAULT 0.00,
          taxable_amount_inr NUMERIC(12, 2) DEFAULT 0.00,
          tax_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
          tax_inr NUMERIC(12, 2) DEFAULT 0.00,
          tax_amount_inr NUMERIC(12, 2) DEFAULT 0.00,
          cgst_amount_inr NUMERIC(12, 2) DEFAULT 0.00,
          cgst_inr NUMERIC(12, 2) DEFAULT 0.00,
          sgst_amount_inr NUMERIC(12, 2) DEFAULT 0.00,
          sgst_inr NUMERIC(12, 2) DEFAULT 0.00,
          igst_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
          igst_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
          total_amount_inr NUMERIC(12, 2) NOT NULL,
          amount_paid_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
          status VARCHAR(50) NOT NULL DEFAULT 'DEMO_ISSUED',
          itemized_charges JSONB DEFAULT '[]'::jsonb,
          itemized_breakdown JSONB DEFAULT '[]'::jsonb,
          gstin_displayed VARCHAR(50) DEFAULT 'DEMO-NOT-REGISTERED',
          notes TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS billing_period_start TIMESTAMPTZ;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS billing_period_end TIMESTAMPTZ;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS period_start TIMESTAMPTZ;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS period_end TIMESTAMPTZ;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS total_calls INT DEFAULT 0;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS call_count INT DEFAULT 0;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS subtotal_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS taxable_amount_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS tax_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS tax_amount_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS cgst_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS sgst_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS igst_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS amount_paid_inr NUMERIC(12, 2) DEFAULT 0.00;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS itemized_charges JSONB DEFAULT '[]'::jsonb;`,
        `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS itemized_breakdown JSONB DEFAULT '[]'::jsonb;`,

        `CREATE TABLE IF NOT EXISTS public.demo_payments (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          demo_invoice_id VARCHAR(100) REFERENCES public.demo_invoices(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          amount_inr NUMERIC(12, 2) NOT NULL,
          payment_reference VARCHAR(100) NOT NULL,
          payment_method VARCHAR(50) NOT NULL DEFAULT 'MOCK_UPI',
          payment_status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',
          simulated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          notes TEXT
        );`,
        // AI Lead Generation & Campaign Enrichment extensions
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS company VARCHAR(255);`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS location VARCHAR(255);`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS assigned_sales_rep VARCHAR(255);`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_analysis JSONB;`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lead_temperature VARCHAR(50);`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_confidence NUMERIC(4, 2);`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS recommended_next_action TEXT;`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS follow_up_required BOOLEAN DEFAULT FALSE;`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS follow_up_status VARCHAR(50) DEFAULT 'PENDING';`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS last_analyzed_call_id VARCHAR(100);`,
        `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_analysis_status VARCHAR(50) DEFAULT 'PENDING';`,
        `CREATE TABLE IF NOT EXISTS public.transcript_lead_analyses (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          call_id VARCHAR(100) NOT NULL REFERENCES public.call_records(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          campaign_id VARCHAR(100) REFERENCES public.campaigns(id) ON DELETE SET NULL,
          lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE SET NULL,
          analysis_version VARCHAR(20) NOT NULL DEFAULT '1.0',
          lead_qualified BOOLEAN NOT NULL DEFAULT FALSE,
          lead_temperature VARCHAR(50) NOT NULL DEFAULT 'UNCLASSIFIED',
          confidence NUMERIC(4, 2) DEFAULT 0.00,
          customer JSONB DEFAULT '{}'::jsonb,
          interest JSONB DEFAULT '{}'::jsonb,
          conversation_analysis JSONB DEFAULT '{}'::jsonb,
          sales JSONB DEFAULT '{}'::jsonb,
          raw_llm_output TEXT,
          structured_output JSONB NOT NULL DEFAULT '{}'::jsonb,
          status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
          error_message TEXT,
          analyzed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          CONSTRAINT uq_call_analysis_version UNIQUE (call_id, analysis_version)
        );`,
        `CREATE INDEX IF NOT EXISTS idx_transcript_analyses_org ON public.transcript_lead_analyses(organization_id);`,
        `CREATE INDEX IF NOT EXISTS idx_transcript_analyses_camp ON public.transcript_lead_analyses(campaign_id);`,
        `CREATE INDEX IF NOT EXISTS idx_transcript_analyses_temp ON public.transcript_lead_analyses(lead_temperature);`,
        `CREATE TABLE IF NOT EXISTS public.lead_temperature_audits (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          previous_temperature VARCHAR(50) NOT NULL,
          new_temperature VARCHAR(50) NOT NULL,
          reason TEXT,
          actor_user_id VARCHAR(100),
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`
      ];

      for (const mStmt of incrementalMigrations) {
        try {
          await pool.query(mStmt);
        } catch {
          // safe skip
        }
      }

      // 2. Otherwise run creation statements once
      const tableCreationStatements = [
        `CREATE TABLE IF NOT EXISTS public.agent_versions (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          agent_id VARCHAR(100) NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          version_number INT NOT NULL,
          bolna_version_id VARCHAR(100),
          config_snapshot JSONB NOT NULL,
          changelog TEXT,
          is_published BOOLEAN NOT NULL DEFAULT FALSE,
          created_by UUID,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          CONSTRAINT uq_agent_version UNIQUE (agent_id, version_number)
        );`,
        `CREATE TABLE IF NOT EXISTS public.lead_activities (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          lead_id VARCHAR(100) NOT NULL,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          activity_type VARCHAR(50) NOT NULL,
          description TEXT NOT NULL,
          performed_by UUID,
          metadata JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `CREATE TABLE IF NOT EXISTS public.lead_notes (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          lead_id VARCHAR(100) NOT NULL,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          content TEXT NOT NULL,
          created_by UUID,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `CREATE TABLE IF NOT EXISTS public.appointments (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          lead_id VARCHAR(100),
          call_record_id VARCHAR(100),
          agent_id VARCHAR(100),
          title VARCHAR(255) NOT NULL,
          description TEXT,
          start_time TIMESTAMPTZ NOT NULL,
          end_time TIMESTAMPTZ NOT NULL,
          timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
          duration_minutes INT DEFAULT 30,
          status VARCHAR(50) NOT NULL DEFAULT 'CONFIRMED',
          attendee_name VARCHAR(255) NOT NULL,
          attendee_email VARCHAR(255),
          attendee_phone VARCHAR(50),
          meeting_link TEXT,
          cancellation_reason TEXT,
          calendar_sync_status VARCHAR(50) DEFAULT 'NOT_CONFIGURED',
          calendar_synced_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `CREATE TABLE IF NOT EXISTS public.calendar_settings (
          organization_id VARCHAR(100) PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
          provider VARCHAR(50) NOT NULL DEFAULT 'LOCAL',
          google_access_token TEXT,
          google_refresh_token TEXT,
          google_token_expiry TIMESTAMPTZ,
          selected_calendar_id VARCHAR(255) DEFAULT 'primary',
          slot_duration_minutes INT DEFAULT 30,
          buffer_minutes INT DEFAULT 15,
          daily_start_time VARCHAR(10) DEFAULT '09:00',
          daily_end_time VARCHAR(10) DEFAULT '18:00',
          business_days JSONB DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY"]'::jsonb,
          timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
          is_active BOOLEAN DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `CREATE TABLE IF NOT EXISTS public.credit_transactions (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          amount_inr NUMERIC(12, 4) NOT NULL,
          transaction_type VARCHAR(50) NOT NULL,
          description TEXT NOT NULL,
          reference_id VARCHAR(100),
          balance_after_inr NUMERIC(12, 4) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `CREATE TABLE IF NOT EXISTS public.billing_pricing_configs (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) REFERENCES public.organizations(id) ON DELETE CASCADE,
          telephony_cost_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 1.8000,
          markup_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.2000,
          effective_rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 5.0000,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
        `CREATE TABLE IF NOT EXISTS public.invoice_payments (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          invoice_id VARCHAR(100) NOT NULL,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          amount_inr NUMERIC(12, 4) NOT NULL,
          payment_method VARCHAR(50) NOT NULL,
          payment_reference VARCHAR(255),
          notes TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
      ];

      for (const stmt of tableCreationStatements) {
        try {
          await pool.query(stmt);
        } catch {
          // Safe skip if exists
        }
      }

      globalForDb.__dbSchemaEnsured = true;
    } catch (err) {
      console.warn('[db] Self-healing schema validation skipped:', err instanceof Error ? err.message : err);
      globalForDb.__dbSchemaEnsured = true;
    } finally {
      globalForDb.__dbSchemaPromise = undefined;
    }
  })();

  return globalForDb.__dbSchemaPromise;
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  if (!globalForDb.__dbSchemaEnsured) {
    await ensureSchemaOnce();
  }

  const start = Date.now();
  let attempts = 0;
  const maxAttempts = 2; // Bounded retry: exactly 1 retry for transient dropped connections

  while (attempts < maxAttempts) {
    attempts++;
    try {
      const res = await pool.query<T>(text, params);
      const duration = Date.now() - start;
      if (process.env.DEBUG_SQL === 'true') {
        console.log('Executed query', { text: text.slice(0, 100), duration, rows: res.rowCount });
      }
      return res;
    } catch (error: any) {
      const isTransientConnError =
        error.code === 'ECONNRESET' ||
        error.code === 'ECONNREFUSED' ||
        error.code === '57P01' ||
        error.code === '57P02' ||
        error.code === '57P03' ||
        error.message?.includes('Connection terminated') ||
        error.message?.includes('connection timeout') ||
        error.message?.includes('timeout expired');

      if (isTransientConnError && attempts < maxAttempts) {
        console.warn(`[db] Transient connection failure on attempt ${attempts}, retrying in 100ms:`, error.message);
        await new Promise((resolve) => setTimeout(resolve, 100));
        continue;
      }

      console.error('Database query error:', {
        text: text.slice(0, 150),
        message: error.message,
        code: error.code,
      });
      throw error;
    }
  }

  throw new Error('Database query failed after retry');
}

export async function withTransaction<T>(
  callback: (client: import('pg').PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  let clientDiscarded = false;

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rbErr: any) {
      console.warn('[db] Rollback failed, discarding client from pool:', rbErr?.message || rbErr);
      clientDiscarded = true;
      client.release(true); // Destroy corrupted client so pool is not polluted
    }
    throw error;
  } finally {
    if (!clientDiscarded) {
      client.release();
    }
  }
}

export const db = {
  query,
  transaction: withTransaction,
  withTransaction,
  pool,
  getSafeConnectionInfo,
  checkDatabaseHealth,
};

export default db;
