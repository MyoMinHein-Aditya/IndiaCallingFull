# IndiaCalling — Feature Parity Checklist

Audit date: 2026-12-01. Scope: public reference `https://indiacallingv2.vercel.app/` compared with the local repo (`indiacalling-v2`, Next.js 15 App Router).

**Method and limits**
- The reference deployment shows only the landing page, `/register` and `/login`. **Authenticated reference pages were not inspected**, because they need a login. The "Reference" column therefore uses the landing-page claims or reads "n/a (behind login)".
- The local repo is the source of truth for authenticated features. Each status comes from reading the code path (route → API → service → table). Nothing was run.
- UI files were being edited during the audit, so UI rows cite files without line numbers. Service and API line numbers were checked at audit time.
- Status key: **Working** = wired end to end in code (runtime still needs env keys). **Partial** = the flow is incomplete. **Missing** = not implemented. **Broken** = gives wrong or misleading results.

## 1. Auth

| Feature | Reference (V2 public) | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Login | email, password, remember me | `/login` → `POST /api/auth/login` → `users`, `organization_members` | Working | "Remember me" is never sent; the cookie `maxAge` is a fixed 7 days (`login/route.ts:132,211`). Login picks the oldest org (`:146-148`, `LIMIT 1`), so there's no org switching. No rate limiting or lockout. |
| Register | 7 fields + Terms/TRAI checkbox | `/register` → `POST /api/auth/register` → `users`, `organizations`, `organization_members` (OWNER) | Partial | The org is created with `balance_inr=0`, ₹5/min (`register/route.ts:68-83`). The Terms/TRAI acknowledgement is client-side only: it isn't in the request body or the zod schema, so consent is never stored. Phone is optional on the server (`register/route.ts:14`). No email verification. |
| Invites | n/a (behind login) | `/invite/accept` → `GET/POST /api/auth/invite[/accept]` → `organization_invitations` (`db.ts:545`) | Partial | Only super-admins can create invites (`super-admin/organizations/[id]/invite/route.ts:45`, `superAdminService.ts:514`), and only for the org owner. The invite URL is returned in the API response (`invite/route.ts:50`), not emailed. Org owners and admins have no way to invite teammates (see §2). |
| Password reset | "Forgot password?" link (goes nowhere) | `/login` shows static help text ("contact your administrator / support@") | Missing | No reset token, reset API or email flow. Signed-in users can change their password (`settings/page.tsx` → `POST /api/auth/change-password`): Working. |

## 2. Organizations, members, roles, permissions

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Tenant workspaces / org isolation | "Dedicated Tenant Workspaces, org isolation" | `organizations`; every query is scoped by `session.organizationId` (`lib/auth/session.ts`) | Working | Isolation is enforced in the application code, not by database RLS. |
| Org profile settings | n/a | `/dashboard/settings` → `/api/organization` | Working | |
| Projects (sub-workspaces) | n/a | `/api/projects[/id]` → `projectService` → `projects` (`db.ts:418`) | Partial | The API exists, but no dashboard page calls `/api/projects`. |
| Member list / role change | "granular role-based permissions" | `/dashboard/team` → `GET/PATCH /api/organization/members` | Partial | Members can be listed and their role changed. Members can't be added, invited or removed from the org UI or API. |
| Roles & permissions | same | `lib/auth/rbac.ts` has 5 fixed roles (OWNER, ADMIN, MANAGER, OPERATOR, VIEWER); `hasPermission` (`rbac.ts:172-180`); per-member `permissions` JSONB (`schema.sql:63`) | Partial | `/dashboard/team/roles` is a read-only matrix built from `ROLE_PERMISSIONS`. The UI can't create custom roles or edit custom permissions, although the column exists. |

## 3. AI agents

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Agent CRUD | n/a | `/dashboard/agents`, `/create`, `/[id]` → `AgentStudioForm.tsx` → `/api/agents[/id]` → `bolnaService.syncAgent` → `agents`, `agent_versions` | Working | |
| Config areas | n/a | 7 studio steps: identity/mode; voice and languages; prompt/templates (`/api/agents/prompt-builder`); greetings; knowledge and pronunciation; conversation rules (LLM, calling windows, interruption/hangup, transfer and calendar tools, extraction schema); readiness and test call | Working | The LLM is fixed to OpenAI `gpt-4o-mini` or Azure (`llmRegistry.ts:7,23`). TTS is fixed to ElevenLabs with 4 voices (`voiceRegistry.ts:11-12,25-52`). `providerCatalog.ts` lists more providers than are actually allowed. |
| Bolna sync (push) | n/a | `bolnaService.createAgentOnBolna / updateAgentOnBolna` (POST/PUT `/v2/agent`, `bolnaService.ts:1826,1926`) with a GET after each write to verify it | Working | IDs starting `mock-`/`local-` skip Bolna (`bolnaService.ts:1758,2100`), so local dev agents are never live. |
| Bolna sync (pull/reverse) | n/a | `POST /api/agents/[id]/sync?direction=reverse` → `reverseSyncAgent` (`bolnaService.ts:2238`) | Working | |
| Sub-agents | n/a | Agents list modal → `/api/agents/[id]/subagents` → `subAgentService` (inherits parent config, `subAgentService.ts:43-80`) | Working | |
| Test call | n/a | Studio step 7 → `POST /api/agents/[id]/test-call` → `bolnaService.dispatchCall` | Working | The calling-window check is skipped whenever `NODE_ENV !== 'production'` **or the client sends `bypassCallingHours: true`** (`test-call/route.ts:105-111`). No suppression-list check. |
| Voices API | n/a | `/api/voices` | Partial | No UI caller. |

## 4. Calling

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Outbound single call | "Outbound … smart cadences" | `SingleCustomerCallModal.tsx` → `POST /api/calls/dispatch` → `bolnaService.dispatchCall` (`POST /call`, `bolnaService.ts:2298-2360`) → `call_records` | Partial | Billing access and the TRAI window are checked (`calls/dispatch/route.ts:160,176`). **The suppression list and lead DNC/consent are not checked** on this path. The lead path (`/api/leads/[id]/dispatch` → `leadService.dispatchCallToLead`, `leadService.ts:1125-1165`) does check DNC, consent and suppression. |
| Inbound calling | "Outbound & Inbound" | `agents.agent_mode` INBOUND and `inbound_welcome_message` only (`schema.sql:96`) | Partial (config only) | No number provisioning or number→agent mapping; `bolnaService` only calls `/v2/agent`, `/call`, `/executions`, `/knowledgebase`. Webhooks for unknown executions return `UNINDEXED` (`callSyncService.ts:94-104`). A placeholder record is created only when `user_data.organization_id` is set, which only outbound dispatch does (`bolnaService.ts:2350`), and its direction is hardcoded `'OUTBOUND'` (`callSyncService.ts:88`). **Inbound calls are not recorded, analysed or billed.** |
| Stop / hang up a live call | n/a | `bolnaService.stopCall` (`bolnaService.ts:2537`) | Missing | No API route or UI calls it. |
| Call webhooks | n/a | `/api/webhooks/bolna` (`telephony` and `voice` re-export it) → `callSyncService.syncExecution` | Working | Auth is skipped when `BOLNA_WEBHOOK_SECRET` is unset (`webhooks/bolna/route.ts:11-12`). The IP allowlist only logs a warning. Header `x-simulate-db-failure` triggers a fault-injection path in production code (`route.ts:32`). |

## 5. Campaigns, cadences, queue, retries, scheduling

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Campaign CRUD, contact import, lead export (JSON/XLSX), pause/cancel | n/a | `/dashboard/campaigns[/id]` → `/api/campaigns/**` → `campaignService`, `campaignImportService` → `campaigns`, `leads` | Working | |
| Start / queue | n/a | `POST /api/campaigns/[id]/start` → `campaignSequentialQueueService.startOrResumeCampaign` | Partial | The queue is strictly sequential: one active call per campaign (`campaignSequentialQueueService.ts:240-249`). `concurrency_limit` is stored but ignored on this path. |
| Auto-advance | "smart cadences" | The webhook completion handler (`callSyncService.ts:737`) calls `handleCallCompletion` (`campaignSequentialQueueService.ts:747`) | Partial | Advancing depends entirely on webhooks or a manual "Reconcile" (`/api/campaigns/[id]/reconcile`). There is no cron, worker or `vercel.json` schedule in the repo. |
| Retries | n/a | `max_attempts_per_lead`, `retry_delay_minutes`, `retry_on_*` (`schema.sql:159-163`), applied in candidate selection (`campaignSequentialQueueService.ts:253-280`) | Partial | When every remaining lead is waiting out its retry delay, the queue returns `QUEUE_EMPTY` (`:380-386`) and nothing retries later. The campaign stalls until someone reconciles it. `retry_on_busy/unanswered/failed` flags are not read in this file. |
| Scheduled start, calling days, daily window | n/a | `schedule_type`, `start_time`, `calling_days`, `daily_start/end_time`; validated by `campaignService.validateCampaignSchedule` (`campaignService.ts:105`) | Broken | The validator is used only by `campaignService.dispatchNextBatch` and `campaignService.startOrResumeCampaign` (`:656,:1115`), and no API route calls either. The live sequential path checks only the global 09:00–21:00 IST window (`campaignSequentialQueueService.ts:87-88`). Scheduled campaigns never start on their own. |
| Busy → callback | n/a | `callbackScheduler.scheduleBusyCallback` (`callbackScheduler.ts:110`, called from `aiLeadAnalysisService.ts:1252`) | Partial | It creates an `appointments` row. Nothing redials it. |

## 6. Leads

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Lead list/detail/notes/activities | n/a | `/dashboard/leads[/id]` → `/api/leads/**` → `leadService` → `leads`, `lead_notes`, `lead_activities` | Working | |
| Scoring | n/a | `/api/leads/scoring-config[/recalculate]` → `leadScoringService` → `organization_lead_scoring_configs` (`db.ts:355`). Applied after each call via `aiLeadAnalysisService.ts:900` | Working | |
| Temperature / AI lead analysis | n/a | `aiLeadAnalysisService.analyzeCallTranscript`, auto-run from `callSyncService.ts:725` → `transcript_lead_analyses` | Working | The manual re-analyse route `POST /api/calls/[id]/analyze` has no UI caller. |
| Salespeople & assignment | n/a | `/api/salespeople`, `/api/leads/[id]/assign` → `salespersonService.assignLeadSalesperson` (`:180`) → `salespeople`, `salesperson_assignments` | Partial | Assignment is manual only: no round-robin or auto-assignment, and the salesperson isn't notified. |
| Lead recovery | n/a | `/api/leads/recover` → `leadRecoveryService` | Working | |

## 7. Appointments, knowledge, call data

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Appointments CRUD/reschedule/cancel, slot validation | n/a | `/dashboard/appointments` → `/api/appointments/**` → `appointmentService` → `appointments`, `calendar_settings` | Working | |
| Google Calendar sync | n/a | `POST /api/appointments/[id]/sync` → `appointmentService.syncGoogleCalendar` (`:1136`) | Broken | There is no Google API call and no OAuth connect flow. It generates a fake `gcal_evt_…` id and marks the appointment `SYNCED` (`appointmentService.ts:1160-1170`). |
| Knowledge base upload (txt/md/csv/json/pdf/url) | n/a | `/dashboard/knowledge` → `/api/knowledge` → `knowledgeService` → `knowledge_documents`, `knowledge_chunks` | Partial | `.doc` and `.docx` are listed as supported (`knowledgeService.ts:22`) but are decoded as UTF-8 text (`:455`), which garbles them. PDF parsing is a hand-rolled stream scan (`:79`). |
| RAG at call time | n/a | `bolnaService.syncAgent` injects up to 5 docs × 1,200 chars into the system prompt at sync time (`bolnaService.ts:2104-2137`) | Partial | No embeddings or vector search. `/api/knowledge/retrieve` uses keyword matching (`knowledgeService.ts:906-911`). Bolna's `/knowledgebase` (`createKnowledgeBaseOnBolna`, `:2046`) has no callers. Knowledge edits only reach Bolna after the agent is re-synced. |
| Call history, transcripts, recordings | n/a | `/dashboard/call-history`, `/calls/transcripts`, `/calls/recordings` → `/api/calls/**` → `callHistoryService` → `call_records` | Working | Recordings are Bolna-hosted URLs (`calls/[id]/recording/route.ts:44`). |

## 8. Reports, AI manager, notifications, CRM

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Dashboard & reports | n/a | `/dashboard`, `/dashboard/reports` → `/api/dashboard/summary`, `/api/billing`, `/api/campaigns`, `/api/audit-logs` → `dashboardService` | Working | |
| AI Manager assistant | n/a | `AiManager` UI → `/api/ai-manager/chat|approve|history` → `aiManagerService`, `aiToolsService`, Groq `openai/gpt-oss-20b` → `ai_conversations`, `ai_messages`, `ai_pending_actions` | Working | Actions wait for user approval, but the approved campaign/dispatch tools always pass `bypassCallingHours: true` (`aiToolsService.ts:2429,2469`). Needs `GROQ_API_KEY`. |
| In-app notifications | n/a | Bell → `/api/notifications/**` → `notificationService` → `notifications`, `user_notification_preferences` | Working | |
| Email notifications | n/a | `notificationService` (approx. `:300-325`) | Broken | If `RESEND_API_KEY` is set, the status is set to `SENT` without calling any provider; the send call is commented out. Without a key the status is `NOT_CONFIGURED`. No email is ever sent. |
| CRM webhooks | n/a | `/dashboard/settings/integrations` → `/api/settings/integrations/crm/**` → `crmWebhookService` (HMAC `x-indiacalling-signature`) → `crm_webhook_configs`, `crm_webhook_deliveries` | Partial | Events fire from call sync and appointments. `next_retry_at` is stored but nothing processes it; retries are manual. URLs containing `example.com` or `webhook.site/mock` get a simulated success (`crmWebhookService.ts:450,638`). |

## 9. Compliance

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| TRAI calling window (09:00–21:00 IST) | "TRAI calling window enforcement" | `telecomCompliance.isWithinCallingHours`, enforced in `bolnaService.dispatchCall` (`:2320-2323`) | Partial | It can be bypassed in several places: campaign auto-advance always bypasses (`campaignSequentialQueueService.ts:828-830`), so a campaign started before 21:00 keeps dialing after hours; reconcile (`:912`); the AI Manager; and client-controlled `body.bypassCallingHours` on `campaigns/[id]/start/route.ts:25`, `leads/[id]/dispatch/route.ts:25` and test-call. The platform `calling_window` setting (`schema.sql:706`) isn't read by the enforcer. |
| DNC / suppression | "DNC registry honoring" | `/dashboard/settings/compliance` → `/api/compliance/suppression` → `compliance_suppression_list` | Partial | Only the org's own list. No national NCPR/NDNC lookup. Enforced on the campaign and lead dispatch paths, but not on `/api/calls/dispatch` or test-call. |
| Consent | "consent verification" | `/api/compliance/consent` → `compliance_consent_records`; `leads.consent_status` | Partial | `complianceService.checkCallingEligibility` (`:201`), which uses org settings such as DLT and calling category, is only called by `/api/compliance/check`, not by any dispatch path. |
| Data deletion (DPDP) | n/a | `/api/compliance/deletion` → `processDeletionRequest` (`complianceService.ts:829`) | Partial | It anonymises `leads` and adds the number to suppression (`:874-896`). It does not purge `call_records.recipient_phone`, transcripts, recordings (Bolna-hosted), `lead_notes`, `transcript_lead_analyses` or appointments. |

## 10. Billing

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Postpaid usage → invoice → payment | n/a | `billingService.finalizeCallBilling` (`:1574`) → `billing_ledger`, `accumulateUsage` → `generateInvoice` (`:725`) → `invoices`, `invoice_payments`; overdue invoices suspend calling (`verifyCallingAccess`, `:466-512`) | Working | `billing_mode` defaults to `POSTPAID` (`schema.sql:42`). Invoice PDFs: `/api/billing/invoices/[id]/pdf`. |
| Prepaid INR wallet | "localized INR prepaid billing" | `organizations.balance_inr`; `POST /api/billing/topup` | Missing | No code debits the wallet for calls (no `balance_inr - …` anywhere), and a ₹0 balance never blocks calling (`test-call/route.ts:86`). The top-up API has no UI caller. |
| Top-up / payment gateway | implied | `topup/route.ts:18` defaults `paymentMethod='RAZORPAY_DEMO'` | Missing | There's no payment gateway. Top-up credits the balance with no payment. `POST /api/billing/invoices {action:'pay'}` (`invoices/route.ts:150-168`) lets any `BILLING_MANAGE` user mark their own invoice paid. `/api/billing/demo` simulates payments. |
| Ledger / transactions / usage views | n/a | `/dashboard/billing`, `/billing/usage`, `/billing/invoices` | Working | `/api/billing/ledger` has no UI caller. |

## 11. Super admin

| Feature | Reference | Implementation | Status | Notes/risk |
|---|---|---|---|---|
| Org management (pause/resume/deactivate/reactivate, support config) | n/a | `/super-admin/organizations` → `/api/super-admin/organizations/**` → `superAdminService` | Working | |
| Impersonation (+ support charge) | n/a | `/api/super-admin/impersonate[/exit|/charge]` signs an org-owner session token with impersonation metadata | Working | The audit insert into `super_admin_audit_logs` is wrapped in try/catch, so a failed audit write doesn't block impersonation. Impersonated sessions bypass maintenance mode (`session.ts:582`). |
| Pricing | n/a | Per-org `telephony_rate_per_min` via `superAdminService.ts:568`; default `billing_pricing_configs` seeded at `billingService.ts:367` | Working | Invoices can be created or marked paid via `/api/super-admin/billing`. |
| Service control | n/a | `/super-admin/service-control` → `/api/super-admin/service-control` → `updateOrganizationCanonicalStatus` | Working | |
| Maintenance mode | n/a | `/super-admin/settings` → `PUT /api/super-admin/settings` → `platform_settings.maintenance_mode`; enforced in `requireSession` (`session.ts:578-600`) | Working | Fails open if the check errors. |
| Analytics, activity, audit | n/a | `/super-admin/analytics|activity|audit` → matching APIs | Working | |

## 12. Languages actually supported

- **Catalog** (`providerCatalog.ts:58-83`): 12 Indic (hi, en-IN, mr, ta, te, bn, gu, kn, ml, pa, or, ur; all `-IN`) and 9 global (en, es, fr, de, ar, ja, pt, ru, zh). The studio uses the Indic list (`AgentStudioForm.tsx:97`); global languages appear only on landing widgets.
- **STT**: Deepgram, sent the language prefix (`bolnaService.ts:870-877`), nova-2 for non-English, nova-3 for English (`:1062`). Per-language support not verified.
- **TTS**: ElevenLabs `eleven_multilingual_v2`, 4 voices (Zara, Tia Mirza, Hemang, Vivek; `voiceRegistry.ts:25-52`).
- **Pronunciation dictionary**: Hindi, Indian English and Hinglish only (`pronunciationService.ts:17`).
- **Conclusion**: Hindi, Hinglish and Indian English are covered end to end. The other Indic languages can be selected, but have no pronunciation support and unverified quality.

## Top gaps (summary)

1. **Calling-window compliance can be bypassed.** Campaign auto-advance always bypasses the TRAI window, and so can client-supplied `bypassCallingHours` flags. Per-campaign schedules, calling days and daily windows are never enforced because they are checked only in dead code.
2. **Inbound calling is config-only.** There's no number provisioning or mapping, and inbound webhooks are dropped as `UNINDEXED`, so inbound calls are never recorded or billed.
3. **The prepaid wallet and payment gateway are missing.** Top-up credits money with no payment, calls never debit the balance, and org billing managers can mark their own invoices paid.
4. **There's no background scheduler.** Campaign retries, scheduled starts, busy-callback redials and CRM webhook retries all wait for webhooks or a manual reconcile.
5. **Some features report fake success:** Google Calendar sync, email notifications, and CRM deliveries to `example.com` URLs.
6. **Auth and team gaps:** no password reset, org admins can't invite or remove members, and Terms/TRAI consent from registration isn't stored.
7. **Compliance coverage is incomplete:** the suppression list isn't checked on direct dispatch or test calls, there's no national DNC registry lookup, consent and eligibility settings aren't enforced at dispatch, and DPDP deletion leaves call records, transcripts and recordings in place.
8. **Knowledge "RAG" is static prompt injection** (5 docs × 1,200 chars, keyword retrieval only), and `.doc`/`.docx` uploads are garbled.
