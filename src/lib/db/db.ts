import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import path from 'path';
import net from 'net';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

const rawConnectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.SUPABASE_DB_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

const connectionString = rawConnectionString.trim().replace(/^["']|["']$/g, '');

const isLocalhost =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1');

// Singleton pattern for Next.js hot reload, multi-route imports, and serverless container reuse
const globalForDb = globalThis as unknown as {
  __dbRealPool?: Pool;
  __dbPglite?: PGlite;
  __dbDriver?: 'pg' | 'pglite';
  __dbSchemaEnsured?: boolean;
  __dbSchemaPromise?: Promise<void>;
};

export class Database {
  /**
   * Check synchronously / quickly if a host and port is open.
   */
  private isPortReachable(port: number, host: string, timeoutMs = 400): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let isConnected = false;

      socket.setTimeout(timeoutMs);
      socket.once('connect', () => {
        isConnected = true;
        socket.destroy();
        resolve(true);
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve(false);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
      socket.connect(port, host);
    });
  }

  private getPgliteInstance(): PGlite {
    if (globalForDb.__dbPglite) {
      return globalForDb.__dbPglite;
    }
    const dbDir = path.join(process.cwd(), 'data', 'db');
    fs.mkdirSync(dbDir, { recursive: true });
    const pglite = new PGlite(dbDir);
    globalForDb.__dbPglite = pglite;
    return pglite;
  }

  private createDatabasePool(): Pool {
    const poolMax = process.env.DB_POOL_MAX ? parseInt(process.env.DB_POOL_MAX, 10) : 20;

    const p = new Pool({
      connectionString,
      max: poolMax,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      ssl: isLocalhost ? false : { rejectUnauthorized: false },
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    p.on('error', (err) => {
      console.error('[pg-pool] Background client error:', err.message);
    });

    return p;
  }

  private getRealPgPool(): Pool {
    if (globalForDb.__dbRealPool) {
      return globalForDb.__dbRealPool;
    }
    const p = this.createDatabasePool();
    globalForDb.__dbRealPool = p;
    return p;
  }

  private async resolveDriver(): Promise<'pg' | 'pglite'> {
    if (globalForDb.__dbDriver) {
      return globalForDb.__dbDriver;
    }

    if (process.env.USE_PGLITE === 'true') {
      globalForDb.__dbDriver = 'pglite';
      return 'pglite';
    }

    // If pointing to external remote PostgreSQL, prefer pg
    if (!isLocalhost && (process.env.DATABASE_URL || process.env.SUPABASE_DB_URL)) {
      globalForDb.__dbDriver = 'pg';
      return 'pg';
    }

    // For localhost, check if port 5432 is actually listening
    try {
      const portOpen = await this.isPortReachable(5432, '127.0.0.1', 300);
      if (portOpen) {
        globalForDb.__dbDriver = 'pg';
        return 'pg';
      }
    } catch {
      // ignore
    }

    // Otherwise fall back to embedded PGlite for seamless zero-config local run
    globalForDb.__dbDriver = 'pglite';
    return 'pglite';
  }

  getSafeConnectionInfo(): {
    host: string;
    port: string;
    database: string;
    user: string;
    ssl: boolean;
    poolMax: number;
    driver?: string;
  } {
    const driver = globalForDb.__dbDriver || 'auto';
    if (driver === 'pglite') {
      return {
        host: 'embedded (PGlite)',
        port: '0',
        database: 'data/db',
        user: 'local',
        ssl: false,
        poolMax: 1,
        driver: 'pglite',
      };
    }

    try {
      const u = new URL(connectionString);
      return {
        host: u.hostname || 'localhost',
        port: u.port || '5432',
        database: u.pathname.replace(/^\//, '') || 'indiacalling_v2',
        user: u.username ? '***' : '',
        ssl: !isLocalhost,
        poolMax: 20,
        driver: 'pg',
      };
    } catch {
      return {
        host: 'localhost',
        port: '5432',
        database: 'indiacalling_v2',
        user: '***',
        ssl: false,
        poolMax: 20,
        driver: 'pg',
      };
    }
  }

  async checkDatabaseHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'offline';
    latencyMs: number;
    pool: {
      total: number;
      idle: number;
      waiting: number;
    };
    connection: ReturnType<Database['getSafeConnectionInfo']>;
    error?: string;
  }> {
    const start = Date.now();
    const connInfo = this.getSafeConnectionInfo();

    try {
      const res = await this.query('SELECT 1 AS healthy;');
      const latencyMs = Date.now() - start;

      if (res.rows?.[0]?.healthy === 1 || res.rows?.[0]?.healthy === '1') {
        return {
          status: latencyMs > 2000 ? 'degraded' : 'healthy',
          latencyMs,
          pool: {
            total: 1,
            idle: 1,
            waiting: 0,
          },
          connection: connInfo,
        };
      }

      return {
        status: 'degraded',
        latencyMs,
        pool: { total: 1, idle: 1, waiting: 0 },
        connection: connInfo,
        error: 'Unexpected query response from database',
      };
    } catch (err: any) {
      return {
        status: 'offline',
        latencyMs: Date.now() - start,
        pool: { total: 0, idle: 0, waiting: 0 },
        connection: connInfo,
        error: err.message || 'Database connection error',
      };
    }
  }

  private async executeRawQuery<T extends QueryResultRow = any>(
    driver: 'pg' | 'pglite',
    text: string,
    params?: any[]
  ): Promise<QueryResult<T>> {
    if (driver === 'pglite') {
      const pglite = this.getPgliteInstance();
      if (!params || params.length === 0) {
        // pglite.exec supports multi-command scripts (like DDL, migrations and multi-statement queries)
        const results = await pglite.exec(text);
        const lastRes = results[results.length - 1] || { rows: [], fields: [], affectedRows: 0 };
        return {
          rows: (lastRes.rows || []) as T[],
          rowCount: lastRes.rowCount ?? (lastRes as any).affectedRows ?? (lastRes.rows ? lastRes.rows.length : 0),
          command: (lastRes as any).command || 'EXEC',
          fields: (lastRes.fields || []).map((f: any) => ({
            name: f.name,
            tableID: 0,
            columnID: 0,
            dataTypeID: f.dataTypeID || 0,
            dataTypeSize: 0,
            dataTypeModifier: 0,
            format: 'text',
          })),
          oid: 0,
        } as unknown as QueryResult<T>;
      }
      const res = await pglite.query(text, params);
      return {
        rows: res.rows as T[],
        rowCount: res.rowCount ?? (res as any).affectedRows ?? res.rows.length,
        command: (res as any).command || 'SELECT',
        fields: (res.fields || []).map((f) => ({
          name: f.name,
          tableID: 0,
          columnID: 0,
          dataTypeID: (f as any).dataTypeID || 0,
          dataTypeSize: 0,
          dataTypeModifier: 0,
          format: 'text',
        })),
        oid: 0,
      } as unknown as QueryResult<T>;
    }

    const p = this.getRealPgPool();
    return p.query<T>(text, params);
  }

  // Self-healing schema validation with concurrent deduplication and fast check
  private async ensureSchemaOnce(): Promise<void> {
    if (globalForDb.__dbSchemaEnsured) return;

    if (globalForDb.__dbSchemaPromise) {
      return globalForDb.__dbSchemaPromise;
    }

    globalForDb.__dbSchemaPromise = (async () => {
      try {
        const driver = await this.resolveDriver();

        // Load schema.sql first if users table does not exist yet
        const checkUsers = await this.executeRawQuery(
          driver,
          `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') as has_users;`
        );
        if (!((checkUsers.rows[0] as any)?.has_users)) {
          const schemaPath = path.join(process.cwd(), 'src', 'lib', 'db', 'schema.sql');
          if (fs.existsSync(schemaPath)) {
            const sql = fs.readFileSync(schemaPath, 'utf8');
            if (driver === 'pglite') {
              const pglite = this.getPgliteInstance();
              await pglite.exec(sql);
            } else {
              const p = this.getRealPgPool();
              await p.query(sql);
            }
          }
        }

        // Fast check: Verify core schema AND latest incremental tables/columns exist
        const checkRes = await this.executeRawQuery(driver, `
        SELECT 
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'platform_admins') AS has_pa,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'projects') AS has_projects,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'demo_invoices') AS has_invoices,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'transcript_lead_analyses') AS has_tla,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'salespeople') AS has_sp,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organizations' AND column_name = 'billing_mode') AS has_bm,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'leads' AND column_name = 'assigned_salesperson_id') AS has_lsp,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'appointments' AND column_name = 'agent_id') AS has_appt_agent,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_super_admin') AS has_isa,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'password_reset_tokens') AS has_prt,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'terms_accepted_at') AS has_terms,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'main_agent_id') AS has_proj_agent,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'demo_payments' AND column_name = 'demo_invoice_number') AS has_pay_invoice_number;
      `);

        const row = checkRes.rows[0] as any;
        if (row?.has_pa && row?.has_projects && row?.has_invoices && row?.has_tla && row?.has_sp && row?.has_bm && row?.has_lsp && row?.has_appt_agent && row?.has_isa && row?.has_prt && row?.has_terms && row?.has_proj_agent && row?.has_pay_invoice_number) {
          // Ensure default seed users exist
          await this.ensureSeedUsers(driver);
          globalForDb.__dbSchemaEnsured = true;
          return;
        }

        // 1. Core Guaranteed Self-Healing DDL
        const coreGuaranteedDdl = [
          `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;`,
          `CREATE TABLE IF NOT EXISTS public.platform_admins (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          role VARCHAR(50) DEFAULT 'SUPER_ADMIN',
          created_at TIMESTAMPTZ DEFAULT NOW(),
          CONSTRAINT uq_platform_admins_user UNIQUE (user_id)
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
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);`,
          `CREATE TABLE IF NOT EXISTS public.platform_settings (
          key VARCHAR(100) PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_by VARCHAR(100)
        );`,
          `INSERT INTO public.platform_settings (key, value) VALUES
          ('max_organizations_capacity', '100'::jsonb),
          ('default_telephony_rate_per_min', '${CUSTOMER_RATE_PER_MIN}'::jsonb),
          ('calling_window', '{"start": "09:00", "end": "21:00", "timezone": "Asia/Kolkata"}'::jsonb),
          ('auto_suspension_overdue_days', '7'::jsonb),
          ('platform_mode', '"PRODUCTION"'::jsonb),
          ('maintenance_mode', 'false'::jsonb)
        ON CONFLICT (key) DO NOTHING;`,
        ];

        for (const stmt of coreGuaranteedDdl) {
          try {
            await this.executeRawQuery(driver, stmt);
          } catch {
            // safe skip
          }
        }

        // Run incremental schema migrations idempotently
        const incrementalMigrations = [
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_mode VARCHAR(30) DEFAULT 'POSTPAID';`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(20) DEFAULT 'MONTHLY';`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS credit_limit_inr NUMERIC(12, 4) DEFAULT 25000.0000;`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS unbilled_usage_inr NUMERIC(12, 4) DEFAULT 0.0000;`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS calling_suspended BOOLEAN DEFAULT FALSE;`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspension_reason TEXT;`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS support_category VARCHAR(50);`,
          `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS support_charge_inr NUMERIC(10, 2) DEFAULT 0.00;`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'UNBILLED';`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT ${CUSTOMER_RATE_PER_MIN};`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS billable_amount_inr NUMERIC(10, 4) DEFAULT 0.0000;`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS call_usage_fee_paise INT NOT NULL DEFAULT 0;`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS processing_fee_paise INT NOT NULL DEFAULT 0;`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS tax_amount_paise INT NOT NULL DEFAULT 0;`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS gross_margin_paise INT NOT NULL DEFAULT 0;`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100);`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'UNBILLED';`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS reversal_reference_id VARCHAR(100);`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS call_charge_paise INT NOT NULL DEFAULT 0;`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS provider_cost_paise INT NOT NULL DEFAULT 0;`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS provider_cost_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000;`,
          `ALTER TABLE public.billing_ledger ADD COLUMN IF NOT EXISTS billing_finalized_at TIMESTAMPTZ DEFAULT timezone('utc', now());`,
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
          `CREATE TABLE IF NOT EXISTS public.lead_temperature_audits (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          previous_temperature VARCHAR(50) NOT NULL,
          new_temperature VARCHAR(50) NOT NULL,
          reason TEXT,
          actor_user_id VARCHAR(100),
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
          `CREATE TABLE IF NOT EXISTS public.organization_invitations (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          email VARCHAR(255) NOT NULL,
          full_name VARCHAR(255),
          role VARCHAR(50) NOT NULL DEFAULT 'MEMBER',
          token VARCHAR(100) NOT NULL UNIQUE,
          created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          expires_at TIMESTAMPTZ NOT NULL,
          accepted_at TIMESTAMPTZ
        );`,
          `CREATE TABLE IF NOT EXISTS public.salespeople (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          name VARCHAR(255) NOT NULL,
          phone_e164 VARCHAR(50) NOT NULL,
          email VARCHAR(255),
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
          `CREATE TABLE IF NOT EXISTS public.salesperson_assignments (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE CASCADE,
          salesperson_id VARCHAR(100),
          salesperson_name VARCHAR(255),
          salesperson_phone VARCHAR(50),
          assigned_by VARCHAR(255),
          status VARCHAR(50) NOT NULL DEFAULT 'ASSIGNED',
          notes TEXT,
          appointment_id VARCHAR(100),
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
          `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS assigned_salesperson_id VARCHAR(100);`,
          `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS salesperson_phone VARCHAR(50);`,
          `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS handoff_status VARCHAR(50);`,
          `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS handoff_date TIMESTAMPTZ;`,
          `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS handoff_notes TEXT;`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS agent_id VARCHAR(100);`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS campaign_id VARCHAR(100);`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS appointment_type VARCHAR(50) DEFAULT 'GENERAL';`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS location TEXT;`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS salesperson_id VARCHAR(100);`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS sales_rep_id VARCHAR(100);`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS salesperson_name VARCHAR(255);`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS salesperson_phone VARCHAR(50);`,
          // Admin-mediated password reset: only the sha256 hash of the single-use token is stored.
          `CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) REFERENCES public.organizations(id) ON DELETE CASCADE,
          token_hash VARCHAR(64) NOT NULL,
          created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          used_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );`,
          `CREATE UNIQUE INDEX IF NOT EXISTS idx_password_reset_tokens_token_hash ON public.password_reset_tokens(token_hash);`,
          `CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON public.password_reset_tokens(user_id);`,
          // Registration terms / TRAI calling-rules acknowledgement
          `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;`,
          `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS terms_version VARCHAR(50);`,
          // projectService reads/writes projects.main_agent_id
          `ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS main_agent_id VARCHAR(100);`,
          `ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE';`,
          `ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;`,
          `ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);`,
          // Columns the app reads and writes that earlier schema versions never created
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS provider_response_received_at TIMESTAMPTZ;`,
          `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS processing_duration_seconds INT;`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS notes TEXT;`,
          `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS booking_source VARCHAR(50);`,
          `ALTER TABLE public.demo_payments ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'DEMO_SETTLED';`,
          `ALTER TABLE public.demo_payments ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());`,
          // Keep last: the fast check above looks for this column
          `ALTER TABLE public.demo_payments ADD COLUMN IF NOT EXISTS demo_invoice_number VARCHAR(100);`
        ];

        for (const mStmt of incrementalMigrations) {
          try {
            await this.executeRawQuery(driver, mStmt);
          } catch {
            // safe skip
          }
        }

        await this.ensureSeedUsers(driver);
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

  /**
   * Provision the platform Super Admin from environment variables. This runs in every
   * environment (including production) but only when BOTH variables are set, so no
   * credential is ever stored in source control. Re-running is safe: the password is
   * only re-hashed when it no longer matches, and the previous built-in demo super
   * admin is deactivated once a configured one exists.
   */
  private async ensureSuperAdmin(driver: 'pg' | 'pglite') {
    const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD || '';
    if (!email || !password) return;
    try {
      const bcrypt = (await import('bcryptjs')).default;
      const existing = await this.executeRawQuery(driver, `SELECT id, password_hash FROM public.users WHERE lower(email) = $1 LIMIT 1;`, [email]);
      let userId: string;
      if (existing.rows.length === 0) {
        const hash = await bcrypt.hash(password, 10);
        const ins = await this.executeRawQuery(
          driver,
          `INSERT INTO public.users (id, email, password_hash, full_name, is_active, is_super_admin)
         VALUES (gen_random_uuid(), $1, $2, 'IndiaCalling Super Admin', TRUE, TRUE) RETURNING id;`,
          [email, hash]
        );
        userId = (ins.rows[0] as any).id;
      } else {
        const row = existing.rows[0] as any;
        userId = row.id;
        const matches = await bcrypt.compare(password, row.password_hash || '');
        if (!matches) {
          const hash = await bcrypt.hash(password, 10);
          await this.executeRawQuery(driver, `UPDATE public.users SET password_hash = $1, is_active = TRUE, is_super_admin = TRUE WHERE id = $2;`, [hash, userId]);
        } else {
          await this.executeRawQuery(driver, `UPDATE public.users SET is_active = TRUE, is_super_admin = TRUE WHERE id = $1;`, [userId]);
        }
      }
      await this.executeRawQuery(
        driver,
        `INSERT INTO public.platform_admins (user_id, role)
       SELECT $1::uuid, 'SUPER_ADMIN' WHERE NOT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = $1::uuid);`,
        [userId]
      );
      // Retire the old built-in demo super admin (its password was published in source).
      await this.executeRawQuery(
        driver,
        `UPDATE public.users SET is_active = FALSE, is_super_admin = FALSE
       WHERE lower(email) = 'superadmin@indiacalling.ai' AND id <> $1::uuid;`,
        [userId]
      );
      await this.executeRawQuery(
        driver,
        `DELETE FROM public.platform_admins WHERE user_id IN (SELECT id FROM public.users WHERE lower(email) = 'superadmin@indiacalling.ai') AND user_id <> $1::uuid;`,
        [userId]
      );
    } catch (err) {
      console.warn('[db] Super admin provisioning skipped:', err instanceof Error ? err.message : err);
    }
  }

  /**
   * Ensure default users and organizations exist for smooth local development.
   */
  private async ensureSeedUsers(driver: 'pg' | 'pglite') {
    await this.ensureSuperAdmin(driver);
    // Seed accounts have well-known passwords. Never create (or re-activate) them in production
    // unless explicitly opted in with SEED_DEMO_USERS=true. Existing rows are never deleted.
    if (process.env.NODE_ENV === 'production' && process.env.SEED_DEMO_USERS !== 'true') {
      return;
    }
    try {
      // 1. Super Admin is provisioned from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD (see ensureSuperAdmin).

      // 2. Seed RSRE Enterprise Organization
      await this.executeRawQuery(
        driver,
        `INSERT INTO public.organizations (id, name, display_name, slug, industry, telephony_rate_per_min, balance_inr, billing_mode, is_active)
       VALUES ('org_1795860088334_40ocat', 'RSRE Real Estate', 'RSRE Real Estate', 'rsre-real-estate', 'Real Estate & Property', ${CUSTOMER_RATE_PER_MIN}, 25000.0000, 'POSTPAID', TRUE)
       ON CONFLICT (id) DO UPDATE SET name = 'RSRE Real Estate', display_name = 'RSRE Real Estate', billing_mode = 'POSTPAID', is_active = TRUE;`
      );

      // Seed RSRE Org Owner (Email: admin_verify@indiacalling.ai, Password: SecurePassword123!)
      await this.executeRawQuery(
        driver,
        `INSERT INTO public.users (id, email, password_hash, full_name, is_active, is_super_admin)
       VALUES ('11111111-2222-3333-4444-555555555555', 'admin_verify@indiacalling.ai', '$2b$10$DWPJB2//lb6ylum35P1TDOUB2UVH1AAYa43ABbZyQdaSE8uX8xTNe', 'Aditya Bajoria', TRUE, FALSE)
       ON CONFLICT (email) DO UPDATE SET full_name = 'Aditya Bajoria', is_active = TRUE;`
      );

      await this.executeRawQuery(
        driver,
        `INSERT INTO public.organization_members (organization_id, user_id, role, is_active)
       VALUES ('org_1795860088334_40ocat', '11111111-2222-3333-4444-555555555555', 'ORGANIZATION_OWNER', TRUE)
       ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'ORGANIZATION_OWNER', is_active = TRUE;`
      );

      // 3. Seed EduTech Demo Organization
      await this.executeRawQuery(
        driver,
        `INSERT INTO public.organizations (id, name, slug, industry, telephony_rate_per_min, balance_inr, billing_mode, is_active)
       VALUES ('org_edutech_mwnim9e6', 'EduTech Global', 'edutech-global', 'Education and EdTech', ${CUSTOMER_RATE_PER_MIN}, 5000.0000, 'POSTPAID', TRUE)
       ON CONFLICT (id) DO UPDATE SET billing_mode = 'POSTPAID', is_active = TRUE;`
      );

      // Seed EduTech Org Owner (Email: admin@edutech.io, Password: Demo@123)
      await this.executeRawQuery(
        driver,
        `INSERT INTO public.users (id, email, password_hash, full_name, is_active, is_super_admin)
       VALUES ('ddf5c356-146b-4f55-9e5a-c1a23a6ee9f6', 'admin@edutech.io', '$2b$10$DWPJB2//lb6ylum35P1TDOUB2UVH1AAYa43ABbZyQdaSE8uX8xTNe', 'EduTech Administrator', TRUE, FALSE)
       ON CONFLICT (email) DO UPDATE SET is_active = TRUE;`
      );

      await this.executeRawQuery(
        driver,
        `INSERT INTO public.organization_members (organization_id, user_id, role, is_active)
       VALUES ('org_edutech_mwnim9e6', 'ddf5c356-146b-4f55-9e5a-c1a23a6ee9f6', 'ORGANIZATION_OWNER', TRUE)
       ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'ORGANIZATION_OWNER', is_active = TRUE;`
      );
    } catch (err) {
      console.warn('[db] Seed users initialization notice:', err instanceof Error ? err.message : err);
    }
  }

  async query<T extends QueryResultRow = any>(
    text: string,
    params?: any[]
  ): Promise<QueryResult<T>> {
    if (!globalForDb.__dbSchemaEnsured) {
      await this.ensureSchemaOnce();
    }

    const driver = await this.resolveDriver();
    const start = Date.now();
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        const res = await this.executeRawQuery<T>(driver, text, params);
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

        if (isTransientConnError && attempts < maxAttempts && driver === 'pg') {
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

  async transaction<T>(
    callback: (client: any) => Promise<T>
  ): Promise<T> {
    if (!globalForDb.__dbSchemaEnsured) {
      await this.ensureSchemaOnce();
    }

    const driver = await this.resolveDriver();
    if (driver === 'pglite') {
      const pglite = this.getPgliteInstance();
      return pglite.transaction(async (tx) => {
        // Provide pg-compatible client interface
        const txClient = {
          query: async (text: string, params?: any[]) => {
            const res = await tx.query(text, params);
            return {
              rows: res.rows,
              rowCount: res.rowCount ?? (res as any).affectedRows ?? res.rows.length,
              command: (res as any).command || 'SELECT',
              fields: res.fields || [],
              oid: 0,
            };
          },
        };
        return callback(txClient);
      });
    }

    const p = this.getRealPgPool();
    const client = await p.connect();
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
        client.release(true);
      }
      throw error;
    } finally {
      if (!clientDiscarded) {
        client.release();
      }
    }
  }

  /** Closes the pooled connections (graceful shutdown and tests). */
  async end(): Promise<void> {
    if (globalForDb.__dbRealPool) {
      await globalForDb.__dbRealPool.end();
      globalForDb.__dbRealPool = undefined;
    }
  }
}

export const db = new Database();
export default db;
