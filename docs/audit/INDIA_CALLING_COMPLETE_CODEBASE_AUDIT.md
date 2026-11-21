# INDIA CALLING — COMPLETE CODEBASE FORENSIC AUDIT & TECHNICAL MASTER DOCUMENTATION

**Phase 1: READ-ONLY TECHNICAL AUDIT REPORT**  
**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Platform Name:** India Calling — Enterprise AI Voice Calling SaaS Platform  
**Target Environment:** Next.js 15 App Router + TypeScript + PostgreSQL / Supabase + Redis + Bolna AI + Groq AI + Vercel  

---

## 1. EXECUTIVE TECHNICAL SUMMARY & DEMO BRIEFING

### 1.1. Platform Overview
**India Calling** is an enterprise-grade AI Voice Calling SaaS platform tailored for the Indian enterprise market. It enables businesses to deploy multilingual AI voice agents that conduct inbound customer support and outbound sales campaigns over the Indian Public Switched Telephone Network (PSTN).

The core technical architecture bridges three specialized cloud platforms:
1. **Next.js 15 Full-Stack SaaS Layer:** Serves the customer organization portal, multi-tenant RBAC, Super Admin platform management, campaign sequential execution queues, calendar scheduling, and postpaid commercial billing.
2. **Bolna AI Voice Engine (`api.bolna.ai`):** Executes real-time PSTN call dispatch, sub-second speech recognition (ASR), Text-to-Speech (TTS) using verified Indian multilingual voice models (Monica, Deepa, Aditya, Aryan), and live conversational call transfer.
3. **Groq AI Intelligence Engine (`api.groq.com`):** High-speed LLM processing (`openai/gpt-oss-20b`) powering post-call transcript analysis, automated HOT/WARM/COLD lead extraction, and the interactive autonomous AI Manager copilot.

---

### 1.2. Master Documentation Directory Links
This master report synthesizes seven deep-dive forensic audit reports created during this inspection:

1. 📂 [Project Folder Structure & Codebase Inventory](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/PROJECT_FOLDER_STRUCTURE.md)
   *Complete inventory of all 432 files, directory trees, responsibilities, and consumers.*
2. 🔌 [Complete API Endpoint Catalog](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/API_ENDPOINT_CATALOG.md)
   *Forensic audit of all 99 Next.js API route handlers, parameters, validations, tables, and consumers.*
3. 🗄️ [Database Architecture & Schema Audit](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/DATABASE_ARCHITECTURE.md)
   *Audit of all 40 database tables, pool configuration, row-level locks, and root-cause analysis of `column "is_super_admin" does not exist`.*
4. 📊 [Feature-by-Feature Implementation Status](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/FEATURE_IMPLEMENTATION_STATUS.md)
   *Module-by-module audit (Modules A through J) classifying code into Verified, Partial, Mock, or Broken states.*
5. 🎙️ [Bolna Voice & Groq AI Deep Integration Audit](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/BOLNA_GROQ_INTEGRATION_AUDIT.md)
   *Deep trace of prompt compilation, welcome message decoupling, Bolna webhook intake, Groq model deprecation, and transcript truncation.*
6. 🧹 [Cleanup Candidates Inventory](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/CLEANUP_CANDIDATES.md)
   *Categorized inventory of 145+ cleanup candidates (171 scripts, temporary env files, duplicate routes).*
7. ⚠️ [Known Issues, Security Risks & Technical Vulnerabilities](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/KNOWN_ISSUES_AND_RISKS.md)
   *Critical, High, Medium, and Low risk analysis with exact code references and demo traps to avoid.*

---

## 2. HIGH-LEVEL SYSTEM ARCHITECTURE

```mermaid
flowchart TD
    subgraph ClientLayer["Client Layer (Browser)"]
        User["Tenant Organization User"]
        SuperAdmin["Platform Super Admin"]
    end

    subgraph EdgeMiddleware["Edge Layer (Next.js Middleware)"]
        MW["src/middleware.ts\n(Route Guard & JWT Session Check)"]
    end

    subgraph AppServer["Next.js 15 Full-Stack App Server (Vercel)"]
        API["99 API Route Handlers (/api/*)"]
        AuthModule["src/lib/auth (JWT, RBAC)"]
        BillingModule["src/lib/billing (₹5/min, Ledger, Invoicing)"]
        CampaignQueue["campaignSequentialQueueService\n(Row Locks: FOR UPDATE)"]
        AIManager["Groq AI Manager (60+ Tools)"]
    end

    subgraph DataLayer["Persistence & Coordination Layer"]
        PG[("PostgreSQL / Supabase\n(40 Tables, Multi-Tenant Isolation)")]
        RedisCache[("Redis Cache\n(ioredis + In-Memory Fallback)")]
    end

    subgraph ExternalProviders["External Third-Party Services"]
        BolnaCloud["Bolna Voice AI Cloud\n(PSTN Calling, TTS, ASR, Webhooks)"]
        GroqCloud["Groq Cloud LLM\n(openai/gpt-oss-20b)"]
    end

    User --> MW
    SuperAdmin --> MW
    MW --> API
    API --> AuthModule
    API --> BillingModule
    API --> CampaignQueue
    API --> AIManager
    API --> PG
    API --> RedisCache
    CampaignQueue --> BolnaCloud
    BolnaCloud --"Webhook (HMAC-SHA256)"--> API
    AIManager --> GroqCloud
```

---

## 3. HOW THE APPLICATION WORKS INTERNALLY: CORE FLOWS

### 3.1. User Sign-in & Tenant Isolation Flow
1. **Credentials Ingestion:** User posts email and password to `/api/auth/login`.
2. **Password Verification:** Queries `public.users` and verifies password hash using `bcrypt.compare`.
3. **Session Issuance:** Issues an HTTP-only cookie named `ic_session` containing a signed JWT token with `userId`, `organizationId`, and user role.
4. **Edge Interception:** `src/middleware.ts` inspects `ic_session`. Super Admins attempting to visit `/dashboard` are routed to `/super-admin`. Tenant users attempting to visit `/super-admin` are routed to `/dashboard`.
5. **In-Route Session Guard:** Every protected API route invokes `requireSession(req)` or `requireSuperAdminSession(req)` in `src/lib/auth/session.ts`. The organization ID is extracted from verified cryptographic claims, ensuring total tenant data isolation.

---

### 3.2. Agent Studio Configuration & Bolna Sync Flow
1. **Configuration Submission:** User configures an agent across 8 tabs in `AgentStudioForm.tsx` and submits to `POST /api/agents` or `PUT /api/agents/[id]`.
2. **Prompt Compilation (`bolnaService.compileCanvasToSystemPrompt`):**
   - Compiles 11 distinct sections into a comprehensive markdown prompt.
   - Injects Indian cultural etiquette (Hindi, Hinglish, Marathi, Odia, Tamil, Telugu greetings).
   - Injects phonetic pronunciation rules (city names, numbers in spoken words).
   - Injects live call transfer triggers and spoken announcements if transfer is enabled.
3. **Decoupling Welcome & Hangup Messages:**
   - Outbound welcome message is extracted separately and passed strictly to Bolna's top-level `welcome_message` field (never prepended to system prompt).
   - Hangup message is formatted into a dedicated closing instruction requiring single spoken delivery before invoking `hangup_call`.
4. **Bolna Cloud Synchronization:** `bolnaService.syncAgent()` sends `POST` or `PUT` to `https://api.bolna.ai/v2/agent` using `process.env.BOLNA_API_KEY`.
5. **Persistence:** The resulting `bolna_agent_id` and full configuration snapshot are saved to `public.agents` and `public.agent_versions`.

---

### 3.3. Strict Sequential Campaign Execution Flow
India Calling enforces a strict **one-call-at-a-time** sequential execution model to ensure high operator visibility and compliance:

```mermaid
sequenceDiagram
    participant User as User / Admin
    participant CampAPI as /api/campaigns/[id]/start
    participant Queue as campaignSequentialQueueService
    participant DB as PostgreSQL
    participant Bolna as Bolna Voice AI
    participant Webhook as /api/webhooks/bolna
    participant Sync as CallSyncService

    User->>CampAPI: Click "Start Campaign"
    CampAPI->>Queue: startOrResumeCampaign()
    Queue->>DB: Lock campaign row (SELECT FOR UPDATE)
    Queue->>DB: Check active calls (INITIATED, RINGING, IN_PROGRESS)
    alt Active Call Already Exists
        Queue-->>CampAPI: Return { action: 'ALREADY_ACTIVE' }
    else Queue Idle
        Queue->>DB: Claim 1 contact (FOR UPDATE SKIP LOCKED LIMIT 1)
        Queue->>Bolna: POST https://api.bolna.ai/call
        Bolna-->>Queue: Return { execution_id }
        Queue->>DB: Insert call_records (status: INITIATED)
        Queue-->>CampAPI: Return { action: 'DISPATCHED', activeCallId }
    end
    Note over Bolna,User: Phone call takes place over PSTN...
    Bolna->>Webhook: Call Completed -> POST /api/webhooks/bolna
    Webhook->>Sync: syncExecution(executionId, payload)
    Sync->>DB: Update call_records (status: COMPLETED, duration, transcript)
    Sync->>DB: Record billable minutes in billing_ledger (idempotent)
    Sync->>Queue: handleCallCompletion(callRecordId, campaignId, 'COMPLETED')
    Queue->>DB: Unlock campaign row
    Queue->>Queue: dispatchNextSequentialLead() -> Dial Next Contact!
```

---

### 3.4. Commercial Postpaid Billing Flow (₹5.00 / Minute)
1. **Calling Access Verification (`billingService.verifyCallingAccess`):**
   - Under no circumstances does ₹0 wallet balance block a call.
   - Evaluates whether the organization has any **overdue unpaid invoices** past grace period.
   - If overdue invoices exist, calling access is suspended; otherwise, access is granted.
2. **Call Duration Settlement (`billingService.finalizeCallBilling`):**
   - Applies commercial 1-minute ceiling rounding:
     $$\text{Billable Minutes} = \max\left(1, \lceil \text{Duration (seconds)} / 60 \rceil\right)$$
     - 8 seconds = 1 minute (₹5.00)
     - 60 seconds = 1 minute (₹5.00)
     - 61 seconds = 2 minutes (₹10.00)
     - 180 seconds = 3 minutes (₹15.00)
   - Multiplies billable minutes by `BASE_CUSTOMER_RATE_PER_MINUTE = 5.00`.
3. **Ledger Recording:** Writes a unique, idempotent ledger transaction to `public.billing_ledger` keyed on `provider_execution_id`.
4. **Invoice Generation:** Monthly or on-demand generation creates tax invoices with 18% GST (CGST 9% + SGST 9% or IGST 18%), SAC Code 9984, and downloadable GST PDFs.

---

### 3.5. Groq Post-Call AI Intelligence Flow
1. **Trigger:** Executed asynchronously upon call completion or on demand via `POST /api/calls/[id]/analyze`.
2. **Sufficiency Check:** If call did not connect or transcript has under 25 characters, Groq is **not** called. Recorded immediately as `INSUFFICIENT INFORMATION` to prevent hallucinations.
3. **Prompt Construction (`aiLeadAnalysisService.ts`):**
   - If transcript exceeds 6,000 characters, applies head/tail trimming (first 2,500 + last 3,500 characters).
   - Requests strict structured JSON conforming to `StructuredAiLeadAnalysis`.
4. **Groq Execution:** Calls `https://api.groq.com/openai/v1/chat/completions` using `openai/gpt-oss-20b`.
5. **Output Ingestion:**
   - Generates 4–8 sentence narrative paragraph summary.
   - Classifies lead as `HOT`, `WARM`, `COLD`, or `INSUFFICIENT INFORMATION` with reasoning.
   - Detects customer sentiment (`POSITIVE`, `NEUTRAL`, `NEGATIVE`, `MIXED`) and primary intent.
   - Persists into `public.transcript_lead_analyses` and updates `public.leads.lead_temperature`.
   - If customer requested a callback, triggers `callbackScheduler.scheduleBusyCallback()` within TRAI calling hours.

---

## 4. DATABASE ARCHITECTURE SUMMARY

The application interacts directly with PostgreSQL via `pg.Pool` without an ORM.

### 4.1. Table Count Breakdown
- **Canonical Schema (`schema.sql`):** 31 tables.
- **Dynamic Startup Tables (`db.ts`):** 7 tables (`platform_admins`, `super_admin_audit_logs`, `projects`, `demo_invoices`, `demo_payments`, `transcript_lead_analyses`, `lead_temperature_audits`).
- **Orphaned Script Tables:** 2 tables (`organization_invitations`, `platform_settings`).
- **Total Tables Queried in Source:** **40 tables**.

### 4.2. Forensic Finding: `column "is_super_admin" does not exist`
- **Root Cause:** `schema.sql` omitted `is_super_admin` from `CREATE TABLE public.users`.
- **Trigger:** `src/lib/auth/session.ts` line 173 queries `COALESCE(u.is_super_admin, FALSE)` on every authenticated tenant request without a try-catch fallback.
- **Why Self-Healing Failed:** `db.ts` line 201 has an early return if `agent_versions` exists, causing it to abort before running the DDL that adds `is_super_admin`.
- **Status Today:** Fixed in production via `scripts/apply_safe_production_auth_sync.js`, but `schema.sql` must be patched post-audit.

---

## 5. REPOSITORY INVENTORY & METRICS

```
Repository Root
├── src/                               # 210 files (Core Application Code)
│   ├── app/                           # App Router (99 API routes, 38 pages)
│   ├── components/                    # 22 React components
│   ├── lib/                           # 41 services, auth, db, redis, billing
│   └── scripts/                       # 2 inspection scripts
├── scripts/                           # 171 files (Migrations, Diagnostics, Tests)
├── docs/                              # 13 files (Documentation & Audit Reports)
├── public/                            # 3 files (Favicon, Logo, Assets)
├── .vercel/                           # 2 files (Deployment Link Cache)
└── Root Configs                       # 33 files (package.json, tsconfig, configs, stubs)
Total Count: 432 files
```

---

## 6. FINAL AUDIT SUMMARY (SECTION 16 COMPLIANCE)

The metrics below represent verified counts from our read-only codebase inspection:

1. **Total Files Inspected:** **432 files**  
   *(Counted via recursive PowerShell file enumeration excluding `.git`, `node_modules`, and `.next`).*
2. **Major Folders Inspected:** **6 top-level directories**  
   *(`/src`, `/scripts`, `/docs`, `/public`, `/.vercel`, and `/` root).*
3. **API Endpoints Discovered:** **99 API Route Handlers**  
   *(Counted via unique `route.ts` files under `src/app/api`).*
4. **Important Functions Documented:** **110+ functions**  
   *(Covering all exported service methods, auth guards, billing calculators, prompt compilers, and webhook handlers across 29 services and auth libraries).*
5. **Database Tables Discovered:** **40 database tables**  
   *(31 in `schema.sql`, 7 dynamic in `db.ts`, and 2 in migration scripts).*
6. **External Integrations Found:** **5 integrations**  
   *(Bolna AI Cloud, Groq Cloud LLM, PostgreSQL/Supabase, Redis/ioredis, Vercel Serverless Hosting).*
7. **Features Fully Implemented:** **26 features**  
   *(Agent Studio, Canvas Compiler, Live Transfer, Sequential Queue, ₹5/min Billing, Webhooks, Groq Analysis, TRAI Compliance, etc.).*
8. **Features Partially Implemented:** **8 features**  
   *(Bolna RAG sync, Team invitations without SMTP, multi-day cron retry loop, etc.).*
9. **Features Broken or Unverified on Fresh DB:** **4 features**  
   *(Google Calendar sync [mock stub], Super Admin Org Creation on unmigrated DB, Service Control Matrix on unmigrated DB, Clean DB migration without patch).*
10. **Known Security and Reliability Risks:** **10 documented findings**  
    *(3 Critical, 3 High, 3 Medium, 1 Low — detailed in [KNOWN_ISSUES_AND_RISKS.md](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/KNOWN_ISSUES_AND_RISKS.md)).*
11. **Potential Cleanup Candidates:** **145+ candidate files**  
    *(35 one-off diagnostic scripts, 2 temporary env snapshots, 10 root markdown stubs, 90+ obsolete test run artifacts — detailed in [CLEANUP_CANDIDATES.md](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/CLEANUP_CANDIDATES.md)).*
12. **Critical Issues Affecting Today's Demo:** **3 items**  
    *(Run only against pre-migrated database, avoid demonstrating Google Calendar sync, understand sequential campaign webhook flow).*
13. **Missing Documentation:** **5 items**  
    *(No documentation of 9 dynamic tables outside `schema.sql`, no documentation of Groq 6000-character transcript truncation, no documentation of the `db.ts` fast-check bypass, no clear production deployment checklist, no guide for offline test scripts).*
14. **Recommended Cleanup Sequence:** **3-stage phased roadmap**  
    *(Stage 1: Zero-risk temporary files; Stage 2: Schema unification & script archiving; Stage 3: Routing consolidation).*

---

## 7. TECHNICAL DEMONSTRATION TALKING POINTS

When presenting India Calling to technical stakeholders:

1. **Highlight the Architecture:** Emphasize the clear boundary between the **telephony voice execution layer** (Bolna running on low-latency audio pipelines) and the **application intelligence layer** (Groq providing high-throughput asynchronous post-call intelligence).
2. **Demonstrate Agent Studio:** Open `src/components/agents/AgentStudioForm.tsx` and show the 8-tab configuration. Explain how the canvas compiler dynamically constructs instructions, enforces Indian pronunciation rules, and strictly decouples welcome messages from system instructions.
3. **Show Sequential Campaign Safety:** Explain how the campaign engine prevents call collisions using PostgreSQL row-level locks (`SELECT FOR UPDATE`), guaranteeing that exactly one contact is active per campaign at any given second.
4. **Show Commercial Billing Transparency:** Open `/dashboard/billing` and `/dashboard/billing/usage`. Walk through the decimal-safe billing engine, demonstrating the 1-minute ceiling rounding at the ₹5.00/minute commercial rate and GST 18% tax breakdown.
5. **Show Real-Time AI Intelligence:** Open `/dashboard/call-history` and open the AI Analysis drawer. Show the 4–8 sentence narrative summary, sentiment score, intent detection, and automated callback scheduling.
