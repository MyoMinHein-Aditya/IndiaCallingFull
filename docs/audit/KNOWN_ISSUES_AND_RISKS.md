# INDIA CALLING — KNOWN ISSUES, SECURITY RISKS & TECHNICAL VULNERABILITIES

**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Repository:** India Calling v2.0 (`Indiacallingversion2`)  
**Scope:** Security, Compliance, Concurrency, and Infrastructure Risk Assessment  

---

## 1. RISK SEVERITY TAXONOMY

- **CRITICAL:** Defects that cause unhandled server crashes, database transaction rollbacks, or block core platform functionality under normal operation.
- **HIGH:** Flaws that introduce data loss, state desynchronization, architectural fragility under production load, or compliance violations.
- **MEDIUM:** Design inconsistencies, schema drift, or missing security rate limiting that could degrade stability or user experience.
- **LOW:** Minor cosmetic issues, in-memory cache fallbacks, or logging warnings that do not disrupt operations.

---

## 2. CRITICAL SEVERITY FINDINGS

### 2.1. CRITICAL: Schema Drift on `public.users.is_super_admin` Causing 500 Server Crashes
- **Source Paths:**
  - `src/lib/db/schema.sql` (lines 9-18)
  - `src/lib/auth/session.ts` (line 173)
  - `src/app/api/auth/login/route.ts` (lines 33-46)
- **Technical Evidence:**
  1. `src/lib/db/schema.sql` defines `CREATE TABLE IF NOT EXISTS public.users` without the column `is_super_admin`.
  2. `src/lib/auth/session.ts` line 173 contains the query:
     ```sql
     SELECT u.id AS user_id, ..., COALESCE(u.is_super_admin, FALSE) AS is_super_admin, ...
     FROM public.users u
     JOIN public.organization_members om ON om.user_id = u.id AND om.organization_id = $2
     ```
  3. Unlike `login/route.ts` (which wrapped this query in a `try...catch` fallback), `session.ts` executes this query with **zero fallback**.
  4. **Impact:** Any database initialized directly from `schema.sql` (or via `npm run db:migrate`) lacks this column. The moment an authenticated tenant user makes an API request, `validateSession()` throws `error: column u.is_super_admin does not exist`, causing a complete system outage (`500 Internal Server Error`).
- **Remedy Required (Post-Audit):**
  Add `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;` into `schema.sql` and `scripts/migrate_db.mjs`.

---

### 2.2. CRITICAL: Missing Production Tables from Baseline `schema.sql`
- **Source Paths:**
  - `src/app/api/super-admin/organizations/route.ts` (line 35)
  - `src/lib/services/superAdminService.ts` (line 500)
  - `scripts/create_remaining_tables.js` (line 19)
  - `scripts/migrate_production_db.js` (line 103)
- **Technical Evidence:**
  1. `superAdminService.createOrganization` executes:
     ```sql
     INSERT INTO public.organization_invitations (organization_id, email, full_name, role, token, expires_at, created_by, created_at)
     VALUES ($1, $2, $3, 'ORGANIZATION_OWNER', $4, $5, $6, NOW())
     ```
  2. The table `public.organization_invitations` is **omitted entirely** from `schema.sql` and `src/lib/db/db.ts`. It exists only in ad-hoc scripts in `scripts/`.
  3. Similarly, `public.platform_settings` (queried by `superAdminService.getPlatformSettings` line 804) is missing from `schema.sql`.
  4. **Impact:** Attempting to provision a new organization or adjust service controls in the Super Admin portal on a fresh database fails immediately with `relation does not exist`.
- **Remedy Required (Post-Audit):**
  Merge the DDL for `organization_invitations` and `platform_settings` into `src/lib/db/schema.sql`.

---

### 2.3. CRITICAL: Fast-Check Bypass in `src/lib/db/db.ts` Disabling Self-Healing Migrations
- **Source Path:** `src/lib/db/db.ts` (lines 199-207)
- **Technical Evidence:**
  ```typescript
  // Fast check in ensureSchemaOnce():
  const checkRes = await pool.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'agent_versions' LIMIT 1;"
  );

  if (checkRes.rowCount && checkRes.rowCount > 0) {
    globalForDb.__dbSchemaEnsured = true;
    return; // <--- ABORTS BEFORE RUNNING EXTENDED DDL!
  }
  ```
- **Technical Evidence:**
  `agent_versions` is one of the earliest tables created by `schema.sql`. If `schema.sql` was executed, `agent_versions` already exists. Therefore, `db.ts` executes an early return on line 206, and **never executes** the subsequent DDL statements (lines 210-350) which add:
  - `CREATE TABLE public.projects`
  - `CREATE TABLE public.demo_invoices`
  - `CREATE TABLE public.demo_payments`
  - `CREATE TABLE public.transcript_lead_analyses`
  - `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_enabled ...`
- **Impact:** Relying on `db.ts` to "self-heal" a fresh database is ineffective because the presence of `agent_versions` disables the rest of the migrations.

---

## 3. HIGH SEVERITY FINDINGS

### 3.1. HIGH: Vercel Serverless Function Execution Timeout on Sequential Campaigns
- **Source Paths:**
  - `src/lib/services/campaignSequentialQueueService.ts`
  - `src/app/api/campaigns/[id]/start/route.ts`
  - `src/app/api/webhooks/bolna/route.ts`
- **Architecture Analysis:**
  India Calling enforces strict sequential dispatch (one call at a time). When a call completes, Bolna sends a webhook to `POST /api/webhooks/bolna`. The webhook handler calls `campaignSequentialQueueService.handleCallCompletion()`, which immediately dispatches the next contact.
- **Risk Scenario:**
  1. On Vercel Serverless Functions, execution lifetime is capped (10s on Hobby, 60s on Pro, 300s max with Fluid Compute).
  2. If Bolna's webhook delivery is delayed, fails, or is dropped due to network issues, the chain of sequential continuation is broken.
  3. Because there is **no persistent daemon worker or durable Redis queue consumer** continuously polling the campaign state, the campaign will stall indefinitely in the `RUNNING` state until a user manually navigates to the campaign page and triggers a manual reconcile.
- **Mitigation:**
  A scheduled Vercel Cron job or durable background worker must be configured to periodically call `POST /api/campaigns/[id]/reconcile` to unstick stalled queues.

---

### 3.2. HIGH: Mid-Dialogue Truncation of Call Transcripts Exceeding 6,000 Characters
- **Source Path:** `src/lib/services/aiLeadAnalysisService.ts` (lines 206-212)
- **Technical Evidence:**
  ```typescript
  // Intelligent chunking / trimming for large transcripts (> 6000 chars)
  let processedTranscript = transcript;
  if (transcript.length > 6000) {
    const startPortion = transcript.slice(0, 2500);
    const endPortion = transcript.slice(-3500);
    processedTranscript = `${startPortion}\n\n... [middle dialogue truncated for token bounds] ...\n\n${endPortion}`;
  }
  ```
- **Finding:**
  When a telephone call lasts longer than approximately 8 to 10 minutes, its transcript typically exceeds 6,000 characters. The service slices out the middle portion of the conversation.
- **Impact:**
  Key customer objections, technical questions, price negotiations, or specific product inquiries discussed in the middle of the call are omitted. The AI analysis engine evaluates only the opening pitch and closing remarks, leading to inaccurate lead classification or missed customer requirements.

---

### 3.3. HIGH: Google Calendar Synchronization Is Non-Functional (Mock Stub)
- **Source Path:** `src/lib/services/appointmentService.ts` (lines 620-645)
- **Technical Evidence:**
  ```typescript
  async syncGoogleCalendar(appointmentId: string): Promise<any> {
    // Stub implementation: Returns not configured without calling Google API
    return {
      synced: false,
      status: 'NOT_CONFIGURED',
      message: 'Google Calendar integration requires OAuth credentials in server environment'
    };
  }
  ```
- **Impact:** While the UI displays a "Google Calendar Sync" button and status indicators, no OAuth 2.0 token exchange or Google Calendar API events are generated.

---

## 4. MEDIUM SEVERITY FINDINGS

### 4.1. MEDIUM: Pricing Discrepancy Between Database Default and Application Constants
- **Source Paths:**
  - `src/lib/db/schema.sql` (line 238) & `scripts/migrate_db.mjs` (line 98):
    `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.5000;`
  - `src/lib/billing/billingService.ts` (line 40):
    `export const BASE_CUSTOMER_RATE_PER_MINUTE = 5.00;`
- **Finding:**
  Older database schemas and migration scripts define the default column value as **₹3.5000**, whereas the production commercial requirement is **₹5.00/minute**.
- **Impact:**
  If an insert statement omits `rate_per_minute` and relies on the PostgreSQL table default, the call will be billed at the legacy ₹3.50 rate instead of ₹5.00. While `billingService.ts` overrides this in application code, the database default represents schema drift.

---

### 4.2. MEDIUM: Lack of Rate Limiting on Public Authentication Routes
- **Source Paths:**
  - `src/app/api/auth/login/route.ts`
  - `src/app/api/auth/register/route.ts`
- **Finding:**
  Neither endpoint implements IP-based or account-based rate limiting via Redis or memory buckets.
- **Impact:**
  Vulnerable to automated brute-force attacks and credential stuffing.

---

### 4.3. MEDIUM: Duplicate Frontend Routing (`/dashboard/calls` vs `/dashboard/call-history`)
- **Source Paths:**
  - `src/app/dashboard/calls/page.tsx`
  - `src/app/dashboard/calls/recordings/page.tsx`
  - `src/app/dashboard/calls/transcripts/page.tsx`
  - `src/app/dashboard/call-history/page.tsx`
- **Finding:**
  `/dashboard/calls` acts merely as an in-browser redirect to `/dashboard/call-history`, while child pages `/dashboard/calls/recordings` and `/dashboard/calls/transcripts` duplicate the slide-out contextual drawers already present in `/dashboard/call-history`.
- **Impact:**
  Creates confusion during code maintenance and technical demonstrations.

---

## 5. LOW SEVERITY FINDINGS

### 5.1. LOW: In-Process Redis Memory Cache Does Not Survive Serverless Cold Starts
- **Source Path:** `src/lib/redis/redis.ts` (lines 15-18)
- **Finding:**
  When `REDIS_URL` is unavailable or localhost, the system falls back to an in-memory `Map` (`global.__memoryCache`).
- **Impact:**
  In a serverless environment (Vercel), memory caches are isolated per container instance and destroyed upon container shutdown. While safe for read-through caches, locks acquired in memory are not distributed.

### 5.2. LOW: Indian Telecom Calling Window Relies on Server Time
- **Source Path:** `src/lib/compliance/telecomCompliance.ts`
- **Finding:**
  `isWithinCallingHours()` converts server `new Date()` to `Asia/Kolkata`.
- **Impact:**
  Safe as long as system clock is synchronized via NTP, but depends on local server clock accuracy.

---

## 6. CRITICAL ISSUES AFFECTING TODAY'S DEMO

If presenting a live demonstration of the platform today, be aware of these 3 specific operational requirements:

1. **Do NOT run a fresh database migration from scratch:**
   - Always run against the pre-migrated Supabase database where `apply_safe_production_auth_sync.js` was applied, otherwise the `column "is_super_admin" does not exist` error will trigger on tenant login.
2. **Do NOT demonstrate Google Calendar synchronization:**
   - The button exists in the UI, but returns `calendar_sync_status: 'NOT_CONFIGURED'`. Focus instead on internal TRAI-compliant automated callbacks.
3. **Sequential Campaign Execution Visibility:**
   - If demonstrating campaign execution, keep the campaign details page open or demonstrate single test calls. Bolna webhooks will advance the queue, but if running on local `localhost:3000` without an ngrok tunnel, use the "Sync Call" / "Reconcile" button on the UI to advance the call state.
