# INDIA CALLING — PROJECT FOLDER & CODEBASE INVENTORY

**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Repository:** India Calling v2.0 (`Indiacallingversion2`)  
**Audit Mode:** Read-Only Forensic Analysis  

---

## 1. REPOSITORY METRICS OVERVIEW

A complete recursive scan of the repository (excluding `.git`, `node_modules`, and `.next`) discovered **432 total files** organized into **6 primary top-level folders**:

| Top-Level Directory | File Count | Primary Purpose | Active Status |
|---|---|---|---|
| `/` (Root directory) | 33 files | Configuration, package manifests, build configs, markdown docs | Active |
| `/src` | 210 files | Production source code (App Router, components, services, auth, DB) | Active (Core) |
| `/scripts` | 171 files | Test suites, database migrations, schema fixes, diagnostic scripts | Mixed (Many cleanup candidates) |
| `/docs` | 13 files | Architectural documentation, audit reports, schema contracts | Active / Documentation |
| `/public` | 3 files | Static assets (logos, favicons, branding images) | Active |
| `/.vercel` | 2 files | Vercel deployment project link cache | Operational |
| **TOTAL** | **432 files** | **Complete Repository Footprint** | |

---

## 2. ROOT DIRECTORY STRUCTURE & CONFIGURATIONS

The root directory contains project configuration, environment blueprints, documentation stubs, and package management files.

```
Indiacallingversion2/
├── .env.example                       # Canonical environment variable blueprint
├── .env.local                         # Active local runtime environment variables
├── .env.production.tmp                # Temporary snapshot of production environment variables
├── .env.vercel.tmp                    # Temporary snapshot of Vercel production environment variables
├── .gitignore                         # Git exclusion rules (node_modules, .next, etc.)
├── AGENT_CONFIGURATION_SCHEMA.md      # Root pointer to docs/audit/AGENT_CONFIGURATION_SCHEMA.md
├── API_CONTRACTS.md                   # API specification documentation
├── ARCHITECTURE.md                    # System architecture design document
├── AUDIT_SUMMARY.md                   # Pointer to docs/audit/AUDIT_SUMMARY.md
├── BILLING_ARCHITECTURE.md            # Pointer to docs/audit/BILLING_ARCHITECTURE.md
├── BOLNA_API_COMPATIBILITY.md         # Pointer to docs/audit/BOLNA_API_COMPATIBILITY.md
├── BOLNA_FEATURE_AUDIT.md             # Pointer to docs/audit/BOLNA_FEATURE_AUDIT.md
├── BUG_FIX_BOLNA_AGENT_NOT_FOUND.md   # Pointer to docs/BUG_FIX_BOLNA_AGENT_NOT_FOUND.md
├── DATABASE_SCHEMA.md                 # Database schema documentation
├── DEVELOPMENT_LOG.md                 # Chronological development log
├── FEATURE_PARITY_MATRIX.md           # Pointer to docs/audit/FEATURE_PARITY_MATRIX.md
├── IMPLEMENTATION_ROADMAP.md          # Pointer to docs/audit/IMPLEMENTATION_ROADMAP.md
├── INTEGRATION_STATUS.md              # Provider integration status report
├── next-env.d.ts                      # Next.js TypeScript declaration file
├── next.config.mjs                    # Next.js configuration (reactStrictMode: true)
├── NEXTJS_ARCHITECTURE.md             # Pointer to docs/audit/NEXTJS_ARCHITECTURE.md
├── package.json                       # Dependencies, scripts, package manifest
├── package-lock.json                  # NPM deterministic dependency tree lock
├── PERFORMANCE_REPORT.md              # Platform performance audit report
├── postcss.config.js                  # PostCSS plugins (tailwindcss, autoprefixer)
├── PROVIDER_MODEL_CATALOG.md          # Pointer to docs/audit/PROVIDER_MODEL_CATALOG.md
├── README.md                          # Repository title placeholder
├── SECURITY_CHECKLIST.md              # Security hardening checklist
├── SECURITY_THREAT_MODEL.md           # Pointer to docs/audit/SECURITY_THREAT_MODEL.md
├── tailwind.config.ts                 # TailwindCSS utility classes & theme configuration
├── TEST_REPORT.md                     # Integration test summary report
├── tsconfig.json                      # TypeScript compiler configuration (strict mode)
└── tsconfig.tsbuildinfo               # Incremental TypeScript build cache artifact
```

### Detailed Analysis of Root Configuration Files

1. **`package.json` (1,091 bytes)**
   - **Responsibility:** Defines runtime dependencies, development toolchains, and npm command scripts.
   - **Key Scripts:**
     - `npm run dev`: Executes `next dev` (development server on port 3000).
     - `npm run build`: Executes `next build` (Next.js production compiler).
     - `npm run start`: Executes `next start` (production web server).
     - `npm run lint`: Executes `next lint`.
     - `npm test`: Executes `npx tsx scripts/unit_tests.mjs`.
     - `npm run db:migrate`: Executes `node scripts/migrate_db.mjs`.
   - **Core Runtime Dependencies:**
     - `next` (15.1.7): Next.js App Router framework.
     - `react` / `react-dom` (18.3.1): UI library.
     - `pg` (8.13.1): Node-postgres client for PostgreSQL / Supabase connection pooling.
     - `ioredis` (6.0.0): Redis client for in-memory caching and lock coordination.
     - `jsonwebtoken` (9.0.2): HMAC-SHA256 session token generation and verification.
     - `bcryptjs` (3.0.2): Salted password hashing and comparison.
     - `zod` (3.24.2): Runtime schema validation for requests.
     - `xlsx` (0.18.5): Excel/CSV workbook parsing for lead import and report generation.
     - `lucide-react` (0.475.0): Icon library.
     - `react-toastify` (11.2.0): In-browser user alert notifications.
     - `tailwind-merge` & `clsx`: Dynamic Tailwind CSS class combination.

2. **`next.config.mjs` (151 bytes)**
   - **Responsibility:** Configures Next.js runtime flags.
   - **Settings:** `reactStrictMode: true`, `poweredByHeader: false`.
   - **Obsolescence:** None. Minimal and functional.

3. **`tsconfig.json` (640 bytes)**
   - **Responsibility:** TypeScript compiler configuration.
   - **Settings:** Strict mode enabled (`"strict": true`), Path alias `@/*` mapped to `./src/*`, `target: "ES2017"`, `lib: ["dom", "dom.iterable", "esnext"]`.

4. **`.env.example` (1,720 bytes)**
   - **Responsibility:** Public blueprint of all required environment variables.
   - **Status:** Actively referenced. Documents PostgreSQL, Redis, Session, Bolna, Azure OpenAI, Groq, App URLs, and Feature Flags.

5. **`.env.production.tmp` & `.env.vercel.tmp` (2,558 bytes each)**
   - **Responsibility:** Temporary deployment snapshots created during manual deployment synchronizations.
   - **Risk/Status:** Redundant temporary files. Contain active connection strings and secrets; cleanup candidates.

---

## 3. SOURCE DIRECTORY STRUCTURE (`/src`)

The `/src` folder contains all active application source code, divided into 5 functional areas:

```
src/
├── middleware.ts                      # Edge routing guard & session validator
├── app/                               # Next.js App Router (Pages, Layouts, API routes)
│   ├── globals.css                    # Tailwind CSS base and theme rules
│   ├── layout.tsx                     # Root HTML & body shell with AuthProvider
│   ├── not-found.tsx                  # Custom 404 error page with Indian branding
│   ├── page.tsx                       # Public landing page & platform presentation
│   ├── api/                           # 99 API Route Handlers
│   ├── dashboard/                     # Tenant Organization Portal (12 routes)
│   ├── invite/                        # Organization invitation onboarding
│   ├── login/                         # User & admin authentication sign-in
│   ├── register/                      # Organization onboarding & self-registration
│   └── super-admin/                   # Platform Super Administrator Portal (8 routes)
├── components/                        # Reusable React UI components (22 files)
│   ├── agents/                        # Agent Studio configuration components
│   ├── auth/                          # Authentication context provider
│   ├── contextual/                    # Deep-dive contextual drawer and slide-out views
│   ├── dashboard/                     # Analytical charts and conversion funnels
│   ├── layout/                        # App shell, navigation header, sidebar, clock
│   ├── notifications/                 # Real-time bell notification dropdown
│   ├── super-admin/                   # Super Admin prompt modal & controls
│   └── ui/                            # Confirm modal, toast container, branding logo
├── lib/                               # Core backend libraries, services, & utilities (41 files)
│   ├── auth/                          # JWT session management & RBAC permission matrix
│   ├── billing/                       # Commercial pricing, ledger, and invoicing engine
│   ├── compliance/                    # TRAI calling hours & phone number sanitization
│   ├── config/                        # AI Manager config & server feature flags
│   ├── db/                            # PostgreSQL connection pool & database DDL
│   ├── observability/                 # System latency and metric counters
│   ├── redis/                         # Redis cache client & in-memory Map fallback
│   ├── services/                      # 29 Domain service singletons
│   └── utils/                         # Structured JSON logger
└── scripts/                           # Database inspection test scripts (2 files)
    ├── inspect_tables.ts
    └── test_groq_direct.ts
```

---

## 4. APP ROUTER DIRECTORY BREAKDOWN (`/src/app`)

### 4.1. Core App Shell Files

- **`src/middleware.ts` (3,921 bytes)**
  - **Responsibility:** Intercepts incoming requests before hitting App Router pages.
  - **Matchers:** `/super-admin/:path*`, `/dashboard/:path*`, `/login`, `/register`.
  - **Logic:** Reads cookie `ic_session`. Decodes JWT payload without secret verification at edge. Directs Super Admins away from `/dashboard` to `/super-admin`, and tenant users away from `/super-admin` to `/dashboard`. Clears expired cookies. Prevents login loops.
  - **Note:** Does not intercept `/api/*` routes; API routes enforce security in-process via `requireSession()`.

- **`src/app/layout.tsx` (1,206 bytes)**
  - **Responsibility:** Top-level HTML shell. Wraps application with `AuthProvider` and `ToastContainer`. Sets metadata and title: *"India Calling — AI Voice Calling SaaS Platform"*.

- **`src/app/page.tsx` (5,913 bytes)**
  - **Responsibility:** Public marketing landing page. Displays feature highlights (Bolna voice engine, ₹5/min pricing, multi-language support, real-time analytics) with direct links to `/login` and `/register`.

- **`src/app/not-found.tsx` (1,206 bytes)**
  - **Responsibility:** Styled 404 page with return-to-dashboard navigation.

### 4.2. Authentication Pages (`/src/app/login`, `/register`, `/invite`)

- **`src/app/login/page.tsx` (6,393 bytes)**
  - **Responsibility:** User and administrator login form. Submits credentials to `POST /api/auth/login`. Sets session cookie `ic_session`. Redirects Super Admins to `/super-admin` and Org Admins to `/dashboard`.
- **`src/app/register/page.tsx` (13,613 bytes)**
  - **Responsibility:** Multi-step organization signup. Collects company name, business category, admin user details, and initial password. Submits to `POST /api/auth/register`.
- **`src/app/invite/accept/page.tsx` (9,292 bytes)**
  - **Responsibility:** Single-use invitation acceptance page for organization owners provisioned by Super Admin. Verifies token via `GET /api/auth/invite?token=...`, collects password, and finalizes account activation via `POST /api/auth/invite/accept`.

### 4.3. Customer Organization Portal (`/src/app/dashboard`)

Contains 12 primary dashboard feature views:

| Page Path | File Size | Description & Features |
|---|---|---|
| `dashboard/page.tsx` | 17,906 bytes | **Executive Dashboard:** Live metrics, active campaigns, volume trends, outcome charts, conversion funnel, recent call activity. |
| `dashboard/agents/page.tsx` | 54,843 bytes | **Agent Studio:** Table of active voice agents, sync status, model badge, quick test call modal, sub-agent associations. |
| `dashboard/agents/create/page.tsx` | 1,294 bytes | **Create Agent:** Wrapper rendering `AgentStudioForm` in creation mode. |
| `dashboard/agents/[id]/page.tsx` | 8,100 bytes | **Agent Detail & Edit:** Renders `AgentStudioForm` populated with agent configuration and version history. |
| `dashboard/appointments/page.tsx` | 49,316 bytes | **Appointments & Callbacks:** Calendar view, upcoming callbacks, slot availability, TRAI compliance, Google Calendar sync status. |
| `dashboard/billing/page.tsx` | 52,182 bytes | **Billing Portal:** Postpaid usage overview, unbilled amount, billable minutes, ₹5/min pricing breakdown, download invoice, payment history. |
| `dashboard/billing/invoices/page.tsx` | 31,084 bytes | **Invoices Archive:** Historical invoice table, GST breakdown (18%), itemized call usage, PDF download trigger. |
| `dashboard/billing/usage/page.tsx` | 8,155 bytes | **Call-wise Usage Breakdown:** Granular per-call ledger entries, duration, seconds-to-minutes ceiling calculation, and charges. |
| `dashboard/call-history/page.tsx` | 79,070 bytes | **Comprehensive Call History:** Unified table of all calls, Bolna status, live audio recordings, multi-speaker transcripts, AI lead intelligence drawer, manual sync button. |
| `dashboard/calls/page.tsx` | 397 bytes | **Alias/Redirect:** Forwards `/dashboard/calls` to `/dashboard/call-history`. |
| `dashboard/calls/recordings/page.tsx` | 5,601 bytes | **Recordings Archive:** Filterable audio recording library with built-in audio player. |
| `dashboard/calls/transcripts/page.tsx` | 9,837 bytes | **Transcripts Archive:** Filterable call transcripts with speaker separation and keyword search. |
| `dashboard/campaigns/page.tsx` | 38,967 bytes | **Campaign Management:** Campaign table, status indicators (RUNNING, PAUSED, COMPLETED), agent mapping, contact count, dispatch triggers. |
| `dashboard/campaigns/[id]/page.tsx` | 18,541 bytes | **Campaign Details:** Granular campaign stats, CSV lead import modal, sequential queue monitor, real-time call tracker. |
| `dashboard/campaigns/queue/page.tsx` | 8,290 bytes | **Sequential Queue Monitor:** Dedicated view showing active in-flight call, claimed lead, and queue backlog. |
| `dashboard/knowledge/page.tsx` | 47,973 bytes | **Knowledge Base:** Document upload (PDF, DOCX, TXT), URL scraper, FAQ manager, chunk inspector, agent assignment. |
| `dashboard/leads/page.tsx` | 67,184 bytes | **Leads & Prospects:** Lead intelligence table, HOT/WARM/COLD tags, AI confidence, recommended actions, notes, manual dispatch. |
| `dashboard/leads/analysis/page.tsx` | 10,939 bytes | **Batch Lead Intelligence:** Aggregate AI analysis dashboard summarizing campaign conversion and sentiment. |
| `dashboard/reports/page.tsx` | 8,081 bytes | **Executive Reports:** Campaign ROI analytics, hourly call distribution, hangup reason breakdowns. |
| `dashboard/settings/page.tsx` | 44,660 bytes | **Organization Profile:** Company legal details, address, logo, business classification, telephony credentials. |
| `dashboard/settings/compliance/page.tsx` | 52,780 bytes | **Compliance Settings:** TRAI calling window, suppression list (DND), customer consent audit, data erasure requests. |
| `dashboard/settings/integrations/page.tsx` | 38,830 bytes | **Integrations Hub:** Bolna credentials, webhook verification, CRM webhooks (HubSpot/Salesforce/Zapier) with test event trigger. |
| `dashboard/settings/notifications/page.tsx` | 13,160 bytes | **Notification Preferences:** Email and in-app alert settings for low balance, campaign completion, and hot leads. |
| `dashboard/team/page.tsx` | 8,161 bytes | **Team Management:** User list, invitations, role assignment (Owner, Admin, Manager, Operator, Viewer). |
| `dashboard/team/roles/page.tsx` | 7,787 bytes | **RBAC Permissions Matrix:** Read-only view of role permissions across the tenant organization. |
| `dashboard/terms/page.tsx` | 15,034 bytes | **Legal & Compliance:** Terms of service, privacy policy, and TRAI telecom guidelines. |

### 4.4. Super Administrator Portal (`/src/app/super-admin`)

Contains 8 platform management views restricted strictly to platform Super Admins:

| Page Path | File Size | Description & Features |
|---|---|---|
| `super-admin/page.tsx` | 23,551 bytes | **Super Admin Dashboard:** System-wide metrics, active organizations, platform revenue, system health, Bolna/Groq/DB status. |
| `super-admin/organizations/page.tsx` | 45,979 bytes | **Organization Management:** Provision new tenant, view all organizations, pause, resume, deactivate, terminate, view usage. |
| `super-admin/billing/page.tsx` | 53,968 bytes | **Platform Billing:** Global pricing config, custom org margins, manual invoice generation from unbilled usage, record payments. |
| `super-admin/service-control/page.tsx` | 18,620 bytes | **Service Control Matrix:** Toggle system features (calling, AI analysis, agent sync) globally or per organization. |
| `super-admin/activity/page.tsx` | 11,221 bytes | **System Activity Stream:** Real-time platform event monitor, active calls, API traffic, background worker state. |
| `super-admin/analytics/page.tsx` | 11,140 bytes | **Platform Analytics:** Total minutes billed, average call duration, voice latency, error rates. |
| `super-admin/audit/page.tsx` | 6,509 bytes | **Super Admin Audit Trail:** Immutable log of admin actions (organization suspensions, margin overrides, prompt changes). |
| `super-admin/settings/page.tsx` | 12,815 bytes | **Platform Settings:** Global TRAI restrictions, emergency kill-switches, maintenance mode, provider keys status. |

---

## 5. COMPONENTS INVENTORY (`/src/components`)

All 22 React components are structured by domain:

### 5.1. Agent Components (`src/components/agents/`)
- **`AgentStudioForm.tsx` (102,201 bytes):**
  - **Responsibility:** The flagship 8-tab agent creation and editing workspace.
  - **Tabs:**
    0. *Agent & Master Prompt:* Agent name, business role, tone, raw prompt or canvas compiler, dynamic variables (`{{lead_name}}`, `{{company}}`).
    1. *Languages & Voice:* Primary language (Hindi, Hinglish, English, regional Indian languages), voice provider selection, pitch/speed, pronunciation dictionary.
    2. *Intelligence:* LLM model selection (Azure OpenAI GPT-4.1 mini), temperature, system rules.
    3. *Knowledge Base:* Association with uploaded knowledge documents and FAQs.
    4. *Calling:* Welcome message (inbound/outbound), hangup message, voicemail detection, ambient noise suppression.
    5. *Engine:* Audio codecs, sampling rates, streaming vs batch TTS, latency optimization.
    6. *Tools & Transfer:* Live call transfer protocol, destination phone number, spoken announcement, transfer prompt conditions.
    7. *Extractions & Webhooks:* Structured parameter extraction schema, CRM webhook destination.
- **`SinglePromptBuilder.tsx` (32,106 bytes):**
  - **Responsibility:** Interactive prompt generator that assists users in drafting system prompts using AI assistance.

### 5.2. Contextual Deep-Dive Components (`src/components/contextual/`)
- **`ContextualLeadsView.tsx` (44,893 bytes):** Slide-over drawer presenting comprehensive lead details, HOT/WARM/COLD classification reasoning, customer sentiment, call transcript preview, and manual temperature override.
- **`ContextualCallLogs.tsx` (13,493 bytes):** Drawer displaying raw call logs, telephony timeline, duration verification, and billing ledger entries.
- **`ContextualKnowledgeView.tsx` (12,231 bytes):** Document preview drawer displaying parsed text and indexed chunks.
- **`ContextualRecordingsView.tsx` (11,376 bytes):** Waveform audio player drawer with speed controls and download button.

### 5.3. Dashboard Analytical Components (`src/components/dashboard/`)
- **`MetricCard.tsx` (1,783 bytes):** Reusable stat card with trend indicator and icon.
- **`VolumeTrends.tsx` (3,433 bytes):** Call volume chart over time (hourly / daily).
- **`OutcomeChart.tsx` (3,807 bytes):** Visual breakdown of call termination statuses (Completed, Unanswered, Busy, Failed).
- **`ConversionFunnel.tsx` (3,617 bytes):** Funnel visualization from Dialed → Connected → Qualified → Hot Lead.
- **`RecentActivity.tsx` (2,974 bytes):** Stream of real-time call and campaign events.

### 5.4. Layout & Navigation (`src/components/layout/`)
- **`DashboardShell.tsx` (5,048 bytes):** Master authenticated layout with sidebar, header, and content container.
- **`Header.tsx` (1,975 bytes):** Top bar with organization switcher, user avatar, and notification bell.
- **`Sidebar.tsx` (7,740 bytes):** Main navigation drawer with active route highlighting and role-based links.
- **`IndianClockAndCalendar.tsx` (11,282 bytes):** Live IST clock and TRAI calling-window status pill (09:00 - 21:00 IST compliance indicator).
- **`FloatingAIAssistant.tsx` (13,339 bytes):** Persistent floating AI Manager chat widget accessible from every dashboard page.

### 5.5. Shared UI & Notifications (`src/components/ui/`, `notifications/`, `super-admin/`)
- **`NotificationBell.tsx` (12,197 bytes):** Notification dropdown displaying unread alerts with mark-as-read actions.
- **`SupportPromptConfigModal.tsx` (24,136 bytes):** Modal allowing Super Admins to inspect and update prompts on behalf of tenant organizations for support triage.
- **`ConfirmDialog.tsx` (5,301 bytes):** Accessible confirmation modal for destructive actions (deletions, suspensions).
- **`IndiaCallingLogo.tsx` (2,233 bytes):** SVG vector branding component.
- **`Toast.tsx` (2,651 bytes):** Reusable toast alert notification wrapper.
- **`AuthProvider.tsx` (5,023 bytes):** React Context Provider managing active user session, organization details, and permissions.

---

## 6. LIBRARIES AND SERVICES INVENTORY (`/src/lib`)

### 6.1. Authentication & RBAC (`src/lib/auth/`)
- **`session.ts` (19,450 bytes):**
  - **Responsibility:** JWT cookie creation (`signSessionToken`), verification (`verifySessionToken`), database session validation (`validateSession`), and server guards (`requireSession`, `requireSuperAdminSession`).
  - **Critical Finding:** Line 173 queries `COALESCE(u.is_super_admin, FALSE)` without a try-catch fallback. If `public.users` lacks `is_super_admin`, tenant token validation fails.
- **`rbac.ts` (6,257 bytes):**
  - **Responsibility:** Defines 5 organization roles (`ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN`, `MANAGER`, `OPERATOR`, `VIEWER`), 26 granular permissions, and permission checker `hasPermission()`.

### 6.2. Database & Data Access (`src/lib/db/`)
- **`db.ts` (22,467 bytes):**
  - **Responsibility:** Initializes `pg.Pool` with connection retry, transaction helper `db.transaction()`, query wrapper `db.query()`, health checker `checkDbHealth()`, and startup self-healing DDL `ensureSchemaOnce()`.
  - **Critical Finding:** Line 201 checks if `agent_versions` exists. If true, it returns immediately and skips lines 210-350 which create `projects`, `demo_invoices`, `transcript_lead_analyses`, and column additions.
- **`schema.sql` (36,309 bytes):**
  - **Responsibility:** The baseline multi-tenant PostgreSQL schema definition (31 tables).

### 6.3. Redis Cache & Coordination (`src/lib/redis/`)
- **`redis.ts` (2,677 bytes):**
  - **Responsibility:** Connects to Redis via `ioredis`. Implements fail-fast retry strategy and in-memory `Map` fallback (`memoryCache`) when Redis is unreachable.
- **`cache.ts` (6,563 bytes):**
  - **Responsibility:** Key-value caching helper with TTL support, JSON serialization, and distributed lock helper (`acquireLock`, `releaseLock`).

### 6.4. Compliance & Telecom Guardrails (`src/lib/compliance/`)
- **`telecomCompliance.ts` (10,879 bytes):**
  - **Responsibility:** Enforces Indian TRAI regulations.
  - **Functions:**
    - `isWithinCallingHours()`: Restricts calling outside 09:00 - 21:00 Asia/Kolkata time.
    - `normalizeIndiaPhone()`: Validates and converts numbers to E.164 (`+91XXXXXXXXXX`).
    - `maskPhone()`: Masks phone numbers (`+91 98*** **210`) for privacy in UI.

### 6.5. Billing & Pricing Engine (`src/lib/billing/`)
- **`billingService.ts` (68,230 bytes):**
  - **Responsibility:** Complete commercial billing engine.
  - **Core Constants:** `BASE_CUSTOMER_RATE_PER_MINUTE = 5.00`, `HISTORICAL_RATE_PER_MIN = 3.50`.
  - **Rounding:** 1-minute ceiling (`Math.max(1, Math.ceil(duration / 60))`).
  - **Features:** Postpaid access validation (`verifyCallingAccess`), ledger recording (`accumulateUsage`), invoice generation (`generateInvoice`), payment recording (`recordPayment`).
- **`demoBillingService.ts` (13,433 bytes):**
  - **Responsibility:** Simulated sandbox billing engine used for offline demonstrations and testing without modifying live invoices.

### 6.6. Core Domain Services (`src/lib/services/` — 29 Services)

| Service File | Size | Primary Responsibility | Key Consumers |
|---|---|---|---|
| `aiLeadAnalysisService.ts` | 28,059 B | Groq-powered post-call transcript analysis, HOT/WARM/COLD classification, narrative generation. | `callSyncService`, `api/calls/[id]/analyze` |
| `aiManagerService.ts` | 18,169 B | Natural language copilot conversation loop, history management, session persistence. | `api/ai-manager/*`, `FloatingAIAssistant` |
| `aiToolsService.ts` | 121,095 B | 60+ autonomous tool execution registry for AI Manager. | `aiManagerService` |
| `appointmentService.ts` | 38,387 B | Appointment scheduling, calendar settings, slot conflict checks. | `api/appointments/*` |
| `auditService.ts` | 1,796 B | Audit log insertion wrapper. | Throughout services |
| `bolnaService.ts` | 97,014 B | Bolna API client, agent CRUD, prompt compiler, call dispatcher, webhook verifier. | `api/agents/*`, `campaignSequentialQueueService` |
| `callbackScheduler.ts` | 7,629 B | Automated TRAI-compliant busy callback scheduler. | `aiLeadAnalysisService`, `callSyncService` |
| `callHistoryService.ts` | 25,235 B | Paginated call query engine with filters and metrics. | `api/calls/*`, `dashboard/call-history` |
| `callSyncService.ts` | 34,332 B | Bolna execution reconciler, transcript saver, billing finalizer, sequential queue trigger. | `api/webhooks/bolna`, `api/calls/[id]/sync` |
| `campaignImportService.ts` | 16,476 B | CSV/Excel file parser, column mapping, phone validation, bulk lead insertion. | `api/campaigns/[id]/contacts/import` |
| `campaignSequentialQueueService.ts` | 37,709 B | Strict one-call-at-a-time sequential campaign execution engine with row locks. | `api/campaigns/[id]/start`, `callSyncService` |
| `campaignService.ts` | 48,163 B | Campaign CRUD, status management, progress analytics. | `api/campaigns/*` |
| `complianceService.ts` | 32,699 B | Suppression list management, consent records, GDPR/DPDP data erasure. | `api/compliance/*` |
| `crmWebhookService.ts` | 28,182 B | Outbound CRM webhook dispatcher with SSRF IP protection and HMAC signatures. | `callSyncService`, `api/settings/integrations/crm/*` |
| `dashboardService.ts` | 10,851 B | Aggregates KPIs, charts, and recent activity for tenant dashboard. | `api/dashboard/summary` |
| `extractionService.ts` | 30,009 B | Evaluates call transcripts against agent-configured JSON extraction schemas. | `callSyncService` |
| `groqService.ts` | 21,572 B | Groq LLM API client (`openai/gpt-oss-20b`), bounded retry, local fallback parser. | `aiLeadAnalysisService`, `aiManagerService` |
| `indianCalendarService.ts` | 23,674 B | Indian national & gazetted holiday calendar, weekend detection. | `appointmentService`, `callbackScheduler` |
| `knowledgeService.ts` | 24,689 B | Document ingestion, PDF stream parser, text chunking, Bolna RAG sync. | `api/knowledge/*` |
| `leadService.ts` | 40,465 B | Lead management, qualification status, notes, temperature audit logging. | `api/leads/*` |
| `llmRegistry.ts` | 3,647 B | Supported LLM model catalog and capabilities. | `AgentStudioForm`, `api/agents` |
| `notificationService.ts` | 14,979 B | In-app notification creation, unread counts, preferences. | `api/notifications/*` |
| `organizationService.ts` | 11,524 B | Organization profile, member management, invitation issuance. | `api/organization/*` |
| `projectService.ts` | 3,754 B | Sub-project workspace grouping within an organization. | `api/projects/*` |
| `promptBuilderService.ts` | 37,685 B | Industry prompt templates (Real Estate, Education, Healthcare, Finance). | `api/agents/prompt-builder` |
| `pronunciationService.ts` | 15,072 B | Phonetic Hindi/Indian English pronunciation dictionaries for Bolna TTS. | `bolnaService`, `AgentStudioForm` |
| `resetService.ts` | 9,884 B | Controlled test data wiping utility for sandbox organizations. | `api/settings/reset-data` |
| `subAgentService.ts` | 8,337 B | Hierarchical sub-agent relationships and delegation rules. | `api/agents/[id]/subagents` |
| `superAdminService.ts` | 71,773 B | Super Admin platform management, organization lifecycle, billing, support overrides. | `api/super-admin/*` |
| `voiceRegistry.ts` | 5,874 B | Catalog of 4 validated Indian voices (Monica, Deepa, Aditya, Aryan). | `api/voices`, `AgentStudioForm` |

---

## 7. SCRIPTS DIRECTORY INVENTORY (`/scripts`)

The `/scripts` folder contains **171 files**. These fall into 4 distinct categories:

1. **Active Core Scripts (2 files):**
   - `scripts/migrate_db.mjs` (10,971 bytes): Referenced in `npm run db:migrate`.
   - `scripts/unit_tests.mjs` (15,219 bytes): Referenced in `npm test`.

2. **Database Migration & Sync Scripts (12 files):**
   - `apply_safe_production_auth_sync.js`, `apply_supabase_migrations.js`, `create_ai_manager_tables.js`, `create_remaining_tables.js`, `migrate_agent_studio.mjs`, `migrate_ai_leads_schema.mjs`, `migrate_ai_manager.mjs`, `migrate_billing_columns.mjs`, `migrate_call_history_indexes.mjs`, `migrate_demo_billing_schema.mjs`, `migrate_production_db.js`, `migrate_v2_mapping.mjs`.

3. **Database Diagnostic Scripts (35 files):**
   - Ad-hoc column checks (`check_agent_columns.js`, `check_billing_columns.mjs`, `diagnose_db_columns.js`, `inspect_prod_db.js`, etc.) created during rapid debugging phases.

4. **Integration & Acceptance Test Suites (122 files):**
   - Verification suites for specific phases (`test_phase1.mjs` through `test_phase11_compliance.mjs`, `test_bolna_e2e_full_pipeline.mjs`, `test_strict_sequential_campaign.ts`, `verify_live_production_auth.ts`).

*Comprehensive classification of all 171 scripts is provided in [CLEANUP_CANDIDATES.md](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/CLEANUP_CANDIDATES.md).*

---

## 8. SUMMARY OBSERVATIONS & IMPLEMENTATION RELATIONSHIPS

1. **Tight Vertical Coupling:** Feature flows (e.g. Call History → AI Analysis → Lead Qualification → Callback Scheduling) are tightly integrated through dedicated services rather than fragmented event buses.
2. **Postgres-Centric State:** PostgreSQL is the single source of truth for all operational states, with row-level locks ensuring concurrency safety in sequential campaigns.
3. **Resilient Provider Fallbacks:** Both Redis and Groq have in-process deterministic fallback mechanisms, preventing system-wide crashes when external services experience rate limits or network degradation.
4. **No Build/Type Errors:** The entire TypeScript tree compiles with 0 errors (`npx tsc --noEmit` verified).
