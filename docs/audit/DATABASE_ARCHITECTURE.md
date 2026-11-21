# INDIA CALLING — DATABASE ARCHITECTURE & SCHEMA FORENSIC AUDIT

**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Repository:** India Calling v2.0 (`Indiacallingversion2`)  
**Database Engine:** PostgreSQL 15+ / Supabase  
**Driver / Client:** `pg` (node-postgres v8.13.1)  
**Schema Definition File:** `src/lib/db/schema.sql` (36,309 bytes)  
**Dynamic Migration Runner:** `src/lib/db/db.ts` (22,467 bytes)  

---

## 1. DATABASE CONNECTION & CONNECTION POOLING ARCHITECTURE

### 1.1. Client Configuration (`src/lib/db/db.ts`)
The application interacts directly with PostgreSQL using the native `pg` (`node-postgres`) driver. There is **no Prisma and no Drizzle ORM**. All queries are parameterized SQL statements executed via an application-level pool singleton.

```typescript
// Connection string fallback hierarchy in src/lib/db/db.ts
const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.SUPABASE_DB_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';
```

- **Pool Configuration:**
  - `max`: 20 connections.
  - `idleTimeoutMillis`: 30,000 ms (30 seconds).
  - `connectionTimeoutMillis`: 10,000 ms (10 seconds fail-fast).
  - `ssl`: Automatically disabled for `localhost` / `127.0.0.1`; enforced with `{ rejectUnauthorized: false }` for cloud providers (Supabase, Neon, AWS RDS).
- **Singleton Persistence:** Preserved across Next.js hot module reloads in development via `globalForDb.__dbPool`.
- **Health Check (`checkDbHealth`):** Performs `SELECT 1 AS alive, NOW() AS server_time;` and measures latency in milliseconds.
- **Transaction Support (`db.transaction`):** Implements an ACID transaction wrapper that acquires a dedicated client from the pool, begins a transaction (`BEGIN`), executes the callback, commits on success (`COMMIT`), and automatically rolls back on error (`ROLLBACK`).

---

## 2. COMPREHENSIVE TABLE INVENTORY (40 TABLES DISCOVERED)

A comprehensive codebase audit reveals **40 database tables** queried by the application source code:
- **31 tables** defined in the canonical DDL `src/lib/db/schema.sql`.
- **7 dynamic tables** created in `src/lib/db/db.ts` under self-healing DDL.
- **2 orphaned tables** created only in migration scripts in `scripts/`.

### 2.1. Complete Table Registry

| Table Name | Source Definition | Purpose | Tenant Scoped | Primary Key |
|---|---|---|---|---|
| `users` | `schema.sql:9` | System users, emails, and password hashes | No (Global) | `id UUID` |
| `organizations` | `schema.sql:44` | Tenant companies, business profiles, balances | Yes (Tenant root) | `id VARCHAR(100)` |
| `organization_members` | `schema.sql:69` | User-to-Organization mapping with RBAC roles | Yes | `id VARCHAR(100)` |
| `agents` | `schema.sql:96` | Voice agents, language, Bolna agent ID, prompts | Yes | `id VARCHAR(100)` |
| `agent_versions` | `schema.sql:138` | Snapshot version history of agent prompts | Yes | `id VARCHAR(100)` |
| `campaigns` | `schema.sql:153` | Outbound calling campaigns, status, schedule | Yes | `id VARCHAR(100)` |
| `leads` | `schema.sql:181` | Contacts imported for campaigns, phone numbers | Yes | `id VARCHAR(100)` |
| `lead_activities` | `schema.sql:21` | Chronological activity log per lead | Yes | `id VARCHAR(100)` |
| `lead_notes` | `schema.sql:33` | Internal sales rep notes on leads | Yes | `id VARCHAR(100)` |
| `call_records` | `schema.sql:205` | Telephony records, execution IDs, status, duration | Yes | `id VARCHAR(100)` |
| `billing_ledger` | `schema.sql:622` | Financial transaction ledger for calls and charges | Yes | `id VARCHAR(100)` |
| `credit_transactions` | `schema.sql:254` | Prepaid credit top-ups and debits | Yes | `id VARCHAR(100)` |
| `invoices` | `schema.sql:358` | Generated GST invoices, amounts, due dates | Yes | `id VARCHAR(100)` |
| `invoice_payments` | `schema.sql:407` | Payment records against issued invoices | Yes | `id VARCHAR(100)` |
| `billing_pricing_configs`| `schema.sql:391` | Admin margins, tax rates, payment terms | Yes (Org/Global) | `id VARCHAR(100)` |
| `appointments` | `schema.sql:269` | Scheduled callbacks and meetings | Yes | `id VARCHAR(100)` |
| `calendar_settings` | `schema.sql:296` | Availability hours, working days, buffer time | Yes | `id VARCHAR(100)` |
| `knowledge_documents` | `schema.sql:314` | Uploaded knowledge files, URLs, and FAQs | Yes | `id VARCHAR(100)` |
| `knowledge_chunks` | `schema.sql:329` | Text chunks extracted from knowledge docs | Yes | `id VARCHAR(100)` |
| `crm_webhook_configs` | `schema.sql:427` | Outbound CRM webhook destination URLs | Yes | `id VARCHAR(100)` |
| `crm_webhook_deliveries`| `schema.sql:446` | Delivery attempts and HTTP response codes | Yes | `id VARCHAR(100)` |
| `user_notification_preferences`| `schema.sql:473` | User-level alert channels | Yes | `id VARCHAR(100)` |
| `notifications` | `schema.sql:493` | In-app user notifications and alerts | Yes | `id VARCHAR(100)` |
| `organization_compliance_settings`| `schema.sql:520` | TRAI calling hours, max retries, consent rules | Yes | `id VARCHAR(100)` |
| `compliance_suppression_list`| `schema.sql:548`| DND numbers blocked from dialing | Yes | `id VARCHAR(100)` |
| `compliance_deletion_requests`| `schema.sql:560`| Right-to-be-forgotten erasure requests | Yes | `id VARCHAR(100)` |
| `compliance_consent_records`| `schema.sql:576`| Explicit calling consent documentation | Yes | `id VARCHAR(100)` |
| `ai_conversations` | `schema.sql:596` | AI Manager chat conversation sessions | Yes | `id VARCHAR(100)` |
| `ai_messages` | `schema.sql:608` | Individual chat messages with tool calls | Yes | `id VARCHAR(100)` |
| `ai_pending_actions` | `schema.sql:653` | Actions proposed by AI requiring user approval | Yes | `id VARCHAR(100)` |
| `audit_logs` | `schema.sql:82` | Tenant user action audit trail | Yes | `id VARCHAR(100)` |
| `platform_admins` | `db.ts:162` | Super Admin users holding platform access | No (Global) | `id VARCHAR(100)` |
| `super_admin_audit_logs`| `db.ts:168` | Platform administrative action audit trail | No (Global) | `id VARCHAR(100)` |
| `projects` | `db.ts:211` | Sub-project workspaces within organizations | Yes | `id VARCHAR(100)` |
| `demo_invoices` | `db.ts:240` | Simulated invoices for sandbox demonstration | Yes | `id VARCHAR(100)` |
| `demo_payments` | `db.ts:289` | Simulated payments for demo invoices | Yes | `id VARCHAR(100)` |
| `transcript_lead_analyses`| `db.ts:312` | Structured Groq post-call intelligence | Yes | `id VARCHAR(100)` |
| `lead_temperature_audits`| `db.ts:338` | Audit log for manual lead temperature changes | Yes | `id VARCHAR(100)` |
| `organization_invitations`| `scripts only` | Single-use cryptographic onboarding tokens | Yes | `id VARCHAR(100)` |
| `platform_settings` | `scripts only` | Platform service control and global toggles | No (Global) | `key VARCHAR(100)` |

---

## 3. CORE RELATIONAL DATA FLOWS

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : has
    USERS ||--o{ ORGANIZATION_MEMBERS : belongs_to
    ORGANIZATIONS ||--o{ AGENTS : owns
    AGENTS ||--o{ AGENT_VERSIONS : versioned_as
    ORGANIZATIONS ||--o{ CAMPAIGNS : creates
    AGENTS ||--o{ CAMPAIGNS : assigned_to
    CAMPAIGNS ||--o{ LEADS : targets
    LEADS ||--o{ CALL_RECORDS : dialed_in
    AGENTS ||--o{ CALL_RECORDS : executes
    CALL_RECORDS ||--o| TRANSCRIPT_LEAD_ANALYSES : analyzed_by
    CALL_RECORDS ||--o| BILLING_LEDGER : billed_as
    ORGANIZATIONS ||--o{ INVOICES : billed_to
    INVOICES ||--o{ INVOICE_PAYMENTS : paid_by
```

### 3.1. Tenant Isolation Architecture
1. **Root Entity (`public.organizations`):** Every operational record (`agents`, `campaigns`, `leads`, `call_records`, `invoices`, `knowledge_documents`) carries a foreign key `organization_id VARCHAR(100) REFERENCES public.organizations(id) ON DELETE CASCADE`.
2. **Session Enforcement:** API routes never allow clients to supply an arbitrary `organization_id`. The server extracts `organizationId` from the verified JWT cookie (`ic_session`) and injects it into every SQL query `WHERE organization_id = $1`.
3. **Cross-Tenant Prevention:** Even if a user alters the URL path (e.g. `/api/campaigns/camp_123`), the query executes `SELECT ... WHERE id = $1 AND organization_id = $2`, preventing unauthorized access.

### 3.2. Concurrency Control & Row-Level Locking
In `src/lib/services/campaignSequentialQueueService.ts`, concurrency is guarded using PostgreSQL row-level locks:
1. `SELECT ... FROM public.campaigns WHERE id = $1 FOR UPDATE`: Locks the campaign row so concurrent requests cannot trigger parallel dispatch loops.
2. `SELECT ... FROM public.leads WHERE campaign_id = $1 AND qualification_status IN ('PENDING', 'QUEUED') ORDER BY created_at ASC FOR UPDATE SKIP LOCKED LIMIT 1`: Atomically claims exactly one lead without blocking concurrent workers.
3. Active Call Check: Queries `SELECT id FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS') LIMIT 1`. If found, dispatch is aborted with `ALREADY_ACTIVE`.

---

## 4. FORENSIC ROOT-CAUSE ANALYSIS: `column "is_super_admin" does not exist`

### 4.1. Incident Summary
During authentication or user lookup, the backend threw an unhandled database exception:
`error: column "is_super_admin" does not exist` or `column u.is_super_admin does not exist`.

### 4.2. Exact Code-Level Evidence

#### Evidence A: Canonical Schema Definition (`src/lib/db/schema.sql`, Lines 9-18)
```sql
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);
```
**Finding:** The column `is_super_admin` is **completely absent** from `CREATE TABLE public.users` in `schema.sql`.

#### Evidence B: Database Migration Runner (`scripts/migrate_db.mjs`)
`scripts/migrate_db.mjs` executes `schema.sql` and an array of 50+ `ALTER TABLE` statements.
**Finding:** `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin` is **missing** from `scripts/migrate_db.mjs`.

#### Evidence C: Partial Resilience in Login Route (`src/app/api/auth/login/route.ts`, Lines 28-48)
```typescript
let userRes;
try {
  userRes = await query(
    `SELECT id, email, password_hash, full_name, is_active,
            COALESCE(is_super_admin, FALSE) AS is_super_admin,
            (SELECT COUNT(*)::int FROM public.platform_admins pa WHERE pa.user_id = public.users.id) AS is_platform_admin
     FROM public.users WHERE email = $1 LIMIT 1;`,
    [email.toLowerCase().trim()]
  );
} catch {
  // Fallback query if is_super_admin column does not exist!
  userRes = await query(
    `SELECT id, email, password_hash, full_name, is_active FROM public.users WHERE email = $1 LIMIT 1;`,
    [email.toLowerCase().trim()]
  );
}
```
**Finding:** The login route developer encountered this error and added a `try...catch` fallback.

#### Evidence D: Missing Fallback in Session Guard (`src/lib/auth/session.ts`, Lines 165-175)
```typescript
// IN validateSession (Invoked on EVERY tenant API request!):
const res = await query(
  `SELECT 
     u.id AS user_id,
     u.email,
     u.full_name,
     u.phone,
     u.is_active AS user_active,
     COALESCE(u.is_super_admin, FALSE) AS is_super_admin,
     u.created_at AS user_created_at,
     o.id AS org_id,
     ...
   FROM public.users u
   JOIN public.organization_members om ON om.user_id = u.id AND om.organization_id = $2`,
  [decoded.userId, decoded.organizationId]
);
```
**Finding:** Unlike the login route, `session.ts` line 173 contains **no try-catch fallback**. Whenever an authenticated tenant user makes a request to any protected route on a database created via `schema.sql`, PostgreSQL throws `column u.is_super_admin does not exist`, returning a `500 Internal Server Error`.

#### Evidence E: The Fast-Check Bypass Bug in `src/lib/db/db.ts` (Lines 199-207)
```typescript
// In db.ts ensureSchemaOnce():
const checkRes = await pool.query(
  "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'agent_versions' LIMIT 1;"
);

if (checkRes.rowCount && checkRes.rowCount > 0) {
  globalForDb.__dbSchemaEnsured = true;
  return; // <--- EARLY RETURN!
}
```
**Finding:** `ensureSchemaOnce()` executes an early return if `agent_versions` exists. If a user initialized a Supabase database using `schema.sql`, `agent_versions` exists immediately, causing `db.ts` to abort before running the incremental migrations that add `is_super_admin`, `projects`, and `transcript_lead_analyses`!

---

## 5. ADDITIONAL SCHEMA DRIFT & ORPHANED TABLES

### 5.1. Missing Table: `public.organization_invitations`
- **Referenced in:** `src/app/api/super-admin/organizations/route.ts` (line 35), `src/lib/services/superAdminService.ts` (line 500), `src/app/api/auth/invite/route.ts` (line 18).
- **Status:** **Omitted from both `schema.sql` and `db.ts`.**
- **Impact:** Provisioning an organization via the Super Admin UI crashes with `relation "public.organization_invitations" does not exist` on a clean database.
- **Remedy:** Table DDL is currently trapped in `scripts/create_remaining_tables.js` and must be merged into canonical `schema.sql`.

### 5.2. Missing Table: `public.platform_settings`
- **Referenced in:** `src/lib/services/superAdminService.ts` (lines 441, 804, 831).
- **Status:** **Omitted from both `schema.sql` and `db.ts`.**
- **Impact:** Updating platform service controls crashes with `relation "public.platform_settings" does not exist`.
- **Remedy:** Table DDL is currently trapped in `scripts/migrate_production_db.js`.

---

## 6. DATABASE RECOVERY & RECONCILIATION SUMMARY

| Schema Anomaly | Affected Modules | Root Cause | Safe Resolution Path |
|---|---|---|---|
| `column u.is_super_admin does not exist` | All authenticated API endpoints | `schema.sql` lacks column; `session.ts` lacks fallback | Add `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;` to `schema.sql` and migration script. |
| `relation organization_invitations does not exist` | Super Admin Org Provisioning | Table only exists in test scripts | Move DDL from `scripts/create_remaining_tables.js` into canonical `schema.sql`. |
| `relation platform_settings does not exist` | Service Control Matrix | Table only exists in migration script | Move DDL from `scripts/migrate_production_db.js` into canonical `schema.sql`. |
| Fast-Check Bypass in `db.ts` | Serverless startup self-healing | `db.ts` returns early if `agent_versions` exists | Remove early return or check each table independently. |
