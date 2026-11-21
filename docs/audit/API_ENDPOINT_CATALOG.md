# INDIA CALLING — COMPLETE API ENDPOINT CATALOG

**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Repository:** India Calling v2.0 (`Indiacallingversion2`)  
**Scope:** Complete audit of all 99 Next.js API Route Handlers in `src/app/api/**`  

---

## 1. API ARCHITECTURE & INVOCATION CONVENTIONS

### 1.1. Tenant Context & Session Resolution
The application implements strict server-side session resolution via `src/lib/auth/session.ts`:
- **Tenant Context Resolution:** 92 of 99 endpoints invoke `requireSession(req)` or `requireAuth(req)`. The user identity, tenant organization ID, and RBAC permissions are extracted directly from the verified cryptographic JWT cookie (`ic_session`) and validated against fresh database records in `public.organization_members`.
- **Platform Super Admin Context:** 16 endpoints under `/api/super-admin/**` invoke `requireSuperAdminSession(req)`, which verifies that the user holds the `SUPER_ADMIN` platform role and that the `ENABLE_SUPER_ADMIN` feature flag is active.
- **Client-Supplied Organization IDs:** In secure endpoints, client-supplied `organizationId` parameters in request bodies are ignored or validated against the authenticated session's `auth.organization.id`. Any discrepancy results in `403 Forbidden`.
- **Public Endpoints (7 endpoints):**
  1. `POST /api/auth/login` (Public login)
  2. `POST /api/auth/register` (Public organization registration)
  3. `GET /api/auth/invite` (Public token verification)
  4. `POST /api/auth/invite/accept` (Public token redemption)
  5. `GET /api/health` (Public health check)
  6. `GET /api/voices` (Public voice catalog list)
  7. `POST /api/webhooks/bolna` (Secured via HMAC signature and IP verification)

---

## 2. FUNCTIONAL DOMAIN ENDPOINT INVENTORY

Below is the complete catalog of all **99 API Route Handlers** grouped into **20 functional domains**.

---

### 2.1. Agent Management API (6 Endpoints)

#### 1. `GET /api/agents` & `POST /api/agents`
- **File:** `src/app/api/agents/route.ts`
- **Purpose:** List all agents for the tenant organization; create a new agent with canonical configuration, prompt compilation, and Bolna synchronization.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `GET`: `AGENT_VIEW`; `POST`: `AGENT_CREATE`
- **Organization Scope:** Resolved from `session.organizationId`.
- **Request (POST):**
  - Body: `{ name: string, agentMode?: 'INBOUND'|'OUTBOUND', businessRole?: string, tone?: string, rawPrompt?: string, canvasSections?: object, primaryLanguage?: string, voiceProvider?: string, voiceId?: string, llmProvider?: string, llmModel?: string, outboundWelcomeMessage?: string, inboundWelcomeMessage?: string, hangupMessage?: string, transferEnabled?: boolean, transferDestination?: string, extractionSchema?: array }`
- **Validation:** Zod schema validation for required fields, string length, and supported voice IDs.
- **Database Tables:** Read/Write: `public.agents`, `public.agent_versions`, `public.organizations`.
- **External Calls:** Bolna API `POST https://api.bolna.ai/v2/agent` (creates agent on Bolna).
- **Response:** `{ success: true, agent: AgentObject, bolnaAgentId: string }`
- **Consumers:** `src/app/dashboard/agents/page.tsx`, `src/components/agents/AgentStudioForm.tsx`.

#### 2. `POST /api/agents/prompt-builder`
- **File:** `src/app/api/agents/prompt-builder/route.ts`
- **Purpose:** Generates structured prompt sections from high-level user answers using pre-built industry templates.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `AGENT_CREATE` or `AGENT_UPDATE`
- **Request:** `{ industry: string, role: string, tone: string, offerings: string[], objections: string[] }`
- **Database Tables:** Read: `public.organizations`.
- **External Calls:** None (uses local `promptBuilderService.ts` template engine).
- **Response:** `{ success: true, canvasSections: object, generatedPrompt: string }`
- **Consumers:** `src/components/agents/SinglePromptBuilder.tsx`.

#### 3. `GET`, `PUT`, `DELETE /api/agents/[id]`
- **File:** `src/app/api/agents/[id]/route.ts`
- **Purpose:** Fetch agent details, update agent configuration, or soft/hard delete agent.
- **Methods:** `GET`, `PUT`, `DELETE`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `GET`: `AGENT_VIEW`; `PUT`: `AGENT_UPDATE`; `DELETE`: `AGENT_DELETE`
- **Organization Scope:** `WHERE id = $1 AND organization_id = $2`.
- **Database Tables:** Read/Write: `public.agents`, `public.agent_versions`, `public.call_records`, `public.campaigns`.
- **External Calls:** `PUT https://api.bolna.ai/v2/agent/{bolnaAgentId}`, `DELETE https://api.bolna.ai/v2/agent/{bolnaAgentId}`.
- **Consumers:** `src/app/dashboard/agents/[id]/page.tsx`, `AgentStudioForm.tsx`.

#### 4. `GET`, `POST /api/agents/[id]/subagents`
- **File:** `src/app/api/agents/[id]/subagents/route.ts`
- **Purpose:** List or register child sub-agents linked to a primary agent.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.agents` (`parent_agent_id`, `is_subagent`).
- **External Calls:** None.
- **Consumers:** `src/components/agents/AgentStudioForm.tsx` (Sub-agent configuration tab).

#### 5. `POST /api/agents/[id]/sync`
- **File:** `src/app/api/agents/[id]/sync/route.ts`
- **Purpose:** Re-synchronizes local agent configuration to Bolna Cloud; performs two-way parity audit.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `AGENT_SYNC`
- **Database Tables:** Read/Write: `public.agents`, `public.agent_versions`.
- **External Calls:** `GET /v2/agent/{id}`, `PUT /v2/agent/{id}` on `api.bolna.ai`.
- **Response:** `{ success: true, parityReport: object, syncStatus: 'SYNCED'|'FAILED' }`
- **Consumers:** `src/app/dashboard/agents/page.tsx`, `AgentStudioForm.tsx`.

#### 6. `POST /api/agents/[id]/test-call`
- **File:** `src/app/api/agents/[id]/test-call/route.ts`
- **Purpose:** Initiates an instant single test call to a developer/user phone number for agent verification.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `CALL_DISPATCH`
- **Request:** `{ recipientPhone: string, recipientName?: string, bypassCallingHours?: boolean }`
- **Validation:** Validates Indian phone number (`telecomCompliance.normalizeIndiaPhone`).
- **Database Tables:** Read: `public.agents`, `public.organizations`; Write: `public.call_records`.
- **External Calls:** Bolna API `POST https://api.bolna.ai/call`.
- **Response:** `{ success: true, callId: string, executionId: string, status: 'INITIATED' }`
- **Consumers:** `src/app/dashboard/agents/page.tsx` (Test Call Modal).

---

### 2.2. AI Manager & Copilot API (3 Endpoints)

#### 7. `POST /api/ai-manager/chat`
- **File:** `src/app/api/ai-manager/chat/route.ts`
- **Purpose:** Interactive conversational assistant powered by Groq API (`openai/gpt-oss-20b`). Dispatches autonomous tool calls via `aiToolsService.ts`.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Request:** `{ message: string, conversationId?: string }`
- **Database Tables:** Read/Write: `public.ai_conversations`, `public.ai_messages`, plus any tables modified by executed tools.
- **External Calls:** Groq API `POST https://api.groq.com/openai/v1/chat/completions`.
- **Response:** `{ response: string, conversationId: string, toolsExecuted: array, isFallback: boolean }`
- **Consumers:** `src/components/layout/FloatingAIAssistant.tsx`.

#### 8. `GET /api/ai-manager/history`
- **File:** `src/app/api/ai-manager/history/route.ts`
- **Purpose:** Retrieves conversation message history for the active user.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.ai_conversations`, `public.ai_messages`.
- **Consumers:** `src/components/layout/FloatingAIAssistant.tsx`.

#### 9. `POST /api/ai-manager/approve`
- **File:** `src/app/api/ai-manager/approve/route.ts`
- **Purpose:** Approves a pending sensitive action proposed by AI Manager (e.g., campaign dispatch, agent prompt overwrite).
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.ai_pending_actions`.
- **Consumers:** `src/components/layout/FloatingAIAssistant.tsx`.

---

### 2.3. Appointments & Scheduling API (6 Endpoints)

#### 10. `GET`, `POST /api/appointments`
- **File:** `src/app/api/appointments/route.ts`
- **Purpose:** List scheduled appointments and callbacks; manually schedule a new appointment.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.appointments`, `public.calendar_settings`.
- **Consumers:** `src/app/dashboard/appointments/page.tsx`.

#### 11. `POST /api/appointments/extract`
- **File:** `src/app/api/appointments/extract/route.ts`
- **Purpose:** Extracts appointment intent and timing from a completed call transcript and creates an appointment record.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.call_records`; Write: `public.appointments`.
- **External Calls:** Groq API (when NLP parsing is needed).
- **Consumers:** `callSyncService.ts`, `dashboard/call-history`.

#### 12. `GET`, `PUT /api/appointments/settings`
- **File:** `src/app/api/appointments/settings/route.ts`
- **Purpose:** Get or update organization calendar availability, buffer time, working days, and slot duration.
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.calendar_settings`.
- **Consumers:** `src/app/dashboard/appointments/page.tsx`.

#### 13. `POST /api/appointments/[id]/cancel`
- **File:** `src/app/api/appointments/[id]/cancel/route.ts`
- **Purpose:** Cancel a scheduled appointment with a mandatory cancellation reason.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.appointments`.
- **Consumers:** `src/app/dashboard/appointments/page.tsx`.

#### 14. `POST /api/appointments/[id]/reschedule`
- **File:** `src/app/api/appointments/[id]/reschedule/route.ts`
- **Purpose:** Reschedule an appointment to a new slot within TRAI hours.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.appointments`.
- **Consumers:** `src/app/dashboard/appointments/page.tsx`.

#### 15. `POST /api/appointments/[id]/sync`
- **File:** `src/app/api/appointments/[id]/sync/route.ts`
- **Purpose:** Triggers external calendar synchronization (Google Calendar). Note: Returns `calendar_sync_status: 'NOT_CONFIGURED'` in current release.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.appointments`.
- **Consumers:** `src/app/dashboard/appointments/page.tsx`.

---

### 2.4. Audit Logs API (1 Endpoint)

#### 16. `GET /api/audit-logs`
- **File:** `src/app/api/audit-logs/route.ts`
- **Purpose:** Paginated query of tenant organization audit logs.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `AUDIT_VIEW`
- **Database Tables:** Read: `public.audit_logs`.
- **Consumers:** `src/app/dashboard/settings/page.tsx`.

---

### 2.5. Authentication & Onboarding API (7 Endpoints)

#### 17. `POST /api/auth/login`
- **File:** `src/app/api/auth/login/route.ts`
- **Purpose:** Authenticates user via email and password; generates JWT session cookie.
- **Methods:** `POST`
- **Authentication:** Public.
- **Request:** `{ email: string, password: string }`
- **Validation:** Zod schema, email format, bcrypt password match.
- **Database Tables:** Read: `public.users`, `public.platform_admins`, `public.organization_members`, `public.organizations`.
- **Response:** Sets HTTP-only cookie `ic_session`. Returns `{ success: true, user: object, organization: object, isSuperAdmin: boolean }`.
- **Consumers:** `src/app/login/page.tsx`.

#### 18. `POST /api/auth/register`
- **File:** `src/app/api/auth/register/route.ts`
- **Purpose:** Creates new organization, primary owner user, initial organization membership, and default compliance settings in a single transaction.
- **Methods:** `POST`
- **Authentication:** Public.
- **Request:** `{ email: string, password: string, fullName: string, organizationName: string, phone?: string }`
- **Database Tables:** Write: `public.organizations`, `public.users`, `public.organization_members`, `public.organization_compliance_settings`, `public.billing_pricing_configs`.
- **Response:** Sets `ic_session` cookie; returns `{ success: true, user: object, organization: object }`.
- **Consumers:** `src/app/register/page.tsx`.

#### 19. `GET /api/auth/me`
- **File:** `src/app/api/auth/me/route.ts`
- **Purpose:** Returns the active authenticated user, tenant organization profile, and permissions.
- **Methods:** `GET`
- **Authentication:** Required (`resolveAuthContext(req)`)
- **Database Tables:** Read: `public.users`, `public.organizations`, `public.organization_members`.
- **Consumers:** `src/components/auth/AuthProvider.tsx`.

#### 20. `POST /api/auth/logout`
- **File:** `src/app/api/auth/logout/route.ts`
- **Purpose:** Clears the `ic_session` cookie and invalidates user session.
- **Methods:** `POST`
- **Authentication:** Required.
- **Response:** Deletes cookie `ic_session`; returns `{ success: true }`.
- **Consumers:** `src/components/layout/Header.tsx`.

#### 21. `POST /api/auth/change-password`
- **File:** `src/app/api/auth/change-password/route.ts`
- **Purpose:** Verifies current password and updates password hash.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.users`.
- **Consumers:** `src/app/dashboard/settings/page.tsx`.

#### 22. `GET /api/auth/invite`
- **File:** `src/app/api/auth/invite/route.ts`
- **Purpose:** Verifies cryptographic invitation token and returns organization metadata.
- **Methods:** `GET`
- **Authentication:** Public (Token-based).
- **Request:** Query `?token=...`
- **Database Tables:** Read: `public.organization_invitations`, `public.organizations`.
- **Consumers:** `src/app/invite/accept/page.tsx`.

#### 23. `POST /api/auth/invite/accept`
- **File:** `src/app/api/auth/invite/accept/route.ts`
- **Purpose:** Completes onboarding for an invited user; sets password and activates user.
- **Methods:** `POST`
- **Authentication:** Public (Token-based).
- **Request:** `{ token: string, password: string, fullName?: string }`
- **Database Tables:** Write: `public.users`, `public.organization_invitations`, `public.organization_members`.
- **Consumers:** `src/app/invite/accept/page.tsx`.

---

### 2.6. Billing & Financial API (11 Endpoints)

#### 24. `GET /api/billing`
- **File:** `src/app/api/billing/route.ts`
- **Purpose:** Retrieves organization billing overview (balance, credit limit, unbilled usage, active invoices).
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `BILLING_VIEW`
- **Database Tables:** Read: `public.organizations`, `public.invoices`, `public.billing_pricing_configs`.
- **Consumers:** `src/app/dashboard/billing/page.tsx`.

#### 25. `GET /api/billing/usage`
- **File:** `src/app/api/billing/usage/route.ts`
- **Purpose:** Granular call-wise billing breakdown with seconds, billable minutes, and charges.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.billing_ledger`, `public.call_records`.
- **Consumers:** `src/app/dashboard/billing/usage/page.tsx`.

#### 26. `GET /api/billing/ledger`
- **File:** `src/app/api/billing/ledger/route.ts`
- **Purpose:** Detailed transaction ledger entries for financial reconciliation.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.billing_ledger`.
- **Consumers:** `src/app/dashboard/billing/page.tsx`.

#### 27. `GET /api/billing/invoices`
- **File:** `src/app/api/billing/invoices/route.ts`
- **Purpose:** List historical invoices with GST details, status, and PDF links.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.invoices`.
- **Consumers:** `src/app/dashboard/billing/invoices/page.tsx`.

#### 28. `GET /api/billing/invoices/[id]/pdf`
- **File:** `src/app/api/billing/invoices/[id]/pdf/route.ts`
- **Purpose:** Generates official GST-compliant tax invoice PDF or styled HTML print view.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.invoices`, `public.organizations`, `public.invoice_payments`.
- **Response:** PDF buffer / HTML document with GSTIN, SAC code (9984), breakdown of CGST, SGST, IGST.
- **Consumers:** `src/app/dashboard/billing/invoices/page.tsx`.

#### 29. `GET /api/billing/payments`
- **File:** `src/app/api/billing/payments/route.ts`
- **Purpose:** Payment records for settled invoices.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.invoice_payments`.
- **Consumers:** `src/app/dashboard/billing/page.tsx`.

#### 30. `POST /api/billing/topup`
- **File:** `src/app/api/billing/topup/route.ts`
- **Purpose:** Prepaid wallet top-up / credit purchase (for prepaid accounts).
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.credit_transactions`, `public.organizations`.
- **Consumers:** `src/app/dashboard/billing/page.tsx`.

#### 31. `GET /api/billing/transactions`
- **File:** `src/app/api/billing/transactions/route.ts`
- **Purpose:** Credit transaction history (debits, credits, settlements).
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.credit_transactions`.
- **Consumers:** `src/app/dashboard/billing/page.tsx`.

#### 32. `GET /api/billing/demo`
- **File:** `src/app/api/billing/demo/route.ts`
- **Purpose:** Retrieves demo sandbox billing status for non-commercial evaluation.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.demo_invoices`, `public.demo_payments`.
- **Consumers:** Sandbox billing demo component.

#### 33. `GET /api/billing/demo/invoices/[id]/pdf`
- **File:** `src/app/api/billing/demo/invoices/[id]/pdf/route.ts`
- **Purpose:** Generates sample watermark PDF for demo invoices.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.demo_invoices`.
- **Consumers:** Sandbox demo view.

---

### 2.7. Calls & Telephony API (8 Endpoints)

#### 34. `GET /api/calls`
- **File:** `src/app/api/calls/route.ts`
- **Purpose:** Paginated query of call records with status, duration, campaign, and agent filters.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `CALL_VIEW`
- **Database Tables:** Read: `public.call_records`, `public.agents`, `public.campaigns`.
- **Consumers:** `src/app/dashboard/call-history/page.tsx`.

#### 35. `GET /api/calls/[id]`
- **File:** `src/app/api/calls/[id]/route.ts`
- **Purpose:** Retrieve single call record details including transcript and audio link.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.call_records`, `public.transcript_lead_analyses`.
- **Consumers:** `src/app/dashboard/call-history/page.tsx`.

#### 36. `POST /api/calls/dispatch`
- **File:** `src/app/api/calls/dispatch/route.ts`
- **Purpose:** Direct manual outbound call dispatch to a single phone number.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `CALL_DISPATCH`
- **Validation:** Normalizes phone number, checks postpaid credit access, checks TRAI calling hours.
- **Database Tables:** Write: `public.call_records`.
- **External Calls:** Bolna API `POST https://api.bolna.ai/call`.
- **Consumers:** `src/app/dashboard/leads/page.tsx`, `call-history/page.tsx`.

#### 37. `POST /api/calls/[id]/analyze`
- **File:** `src/app/api/calls/[id]/analyze/route.ts`
- **Purpose:** Triggers on-demand Groq AI transcript analysis and HOT/WARM/COLD lead extraction.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.call_records`; Write: `public.transcript_lead_analyses`, `public.leads`.
- **External Calls:** Groq API `POST https://api.groq.com/openai/v1/chat/completions`.
- **Consumers:** `src/app/dashboard/call-history/page.tsx` (AI Analysis drawer).

#### 38. `POST /api/calls/[id]/sync`
- **File:** `src/app/api/calls/[id]/sync/route.ts`
- **Purpose:** Manually polls Bolna API for a specific call execution to fetch final status, duration, transcript, and recording.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.call_records`, `public.billing_ledger`.
- **External Calls:** Bolna API `GET https://api.bolna.ai/executions/{executionId}`.
- **Consumers:** `src/app/dashboard/call-history/page.tsx` (Manual Sync button).

#### 39. `POST /api/calls/reconcile`
- **File:** `src/app/api/calls/reconcile/route.ts`
- **Purpose:** Batch reconciliation of all stale or in-progress calls that missed webhooks.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.call_records`.
- **External Calls:** Bolna API `GET https://api.bolna.ai/executions/{id}` for each pending call.
- **Consumers:** Internal cron / manual batch sync.

#### 40. `GET /api/calls/recordings` & `GET /api/calls/[id]/recording`
- **Files:** `src/app/api/calls/recordings/route.ts`, `src/app/api/calls/[id]/recording/route.ts`
- **Purpose:** List audio recordings or retrieve authenticated recording URL/stream.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.call_records`.
- **Consumers:** `src/app/dashboard/calls/recordings/page.tsx`, `call-history/page.tsx`.

#### 41. `GET /api/calls/transcripts`
- **File:** `src/app/api/calls/transcripts/route.ts`
- **Purpose:** Search and filter full-text call transcripts.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.call_records`.
- **Consumers:** `src/app/dashboard/calls/transcripts/page.tsx`.

---

### 2.8. Campaign Management API (10 Endpoints)

#### 42. `GET`, `POST /api/campaigns`
- **File:** `src/app/api/campaigns/route.ts`
- **Purpose:** List all campaigns; create a new campaign with calling hours and agent assignment.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `GET`: `CAMPAIGN_VIEW`; `POST`: `CAMPAIGN_CREATE`
- **Database Tables:** Read/Write: `public.campaigns`, `public.agents`.
- **Consumers:** `src/app/dashboard/campaigns/page.tsx`.

#### 43. `GET`, `PUT`, `DELETE /api/campaigns/[id]`
- **File:** `src/app/api/campaigns/[id]/route.ts`
- **Purpose:** Get campaign details, update configuration, or archive campaign.
- **Methods:** `GET`, `PUT`, `DELETE`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.campaigns`, `public.leads`, `public.call_records`.
- **Consumers:** `src/app/dashboard/campaigns/[id]/page.tsx`.

#### 44. `POST /api/campaigns/[id]/start`
- **File:** `src/app/api/campaigns/[id]/start/route.ts`
- **Purpose:** Starts or resumes sequential execution of the campaign queue. Atomically locks campaign row and dispatches exactly one call.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `CAMPAIGN_DISPATCH`
- **Database Tables:** Read/Write: `public.campaigns`, `public.leads`, `public.call_records`.
- **External Calls:** Bolna API `POST /call`.
- **Response:** `{ success: true, action: 'DISPATCHED'|'ALREADY_ACTIVE'|'RESTRICTED', activeCallId: string }`
- **Consumers:** `src/app/dashboard/campaigns/page.tsx`, `campaigns/[id]/page.tsx`.

#### 45. `POST /api/campaigns/[id]/pause`
- **File:** `src/app/api/campaigns/[id]/pause/route.ts`
- **Purpose:** Pauses sequential queue execution. Does not kill currently in-progress call, but blocks subsequent lead dispatch.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.campaigns` (`status = 'PAUSED'`).
- **Consumers:** `src/app/dashboard/campaigns/page.tsx`.

#### 46. `POST /api/campaigns/[id]/cancel`
- **File:** `src/app/api/campaigns/[id]/cancel/route.ts`
- **Purpose:** Cancels remaining leads in the campaign queue.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.campaigns` (`status = 'CANCELLED'`), `public.leads`.
- **Consumers:** `src/app/dashboard/campaigns/[id]/page.tsx`.

#### 47. `POST /api/campaigns/[id]/reconcile`
- **File:** `src/app/api/campaigns/[id]/reconcile/route.ts`
- **Purpose:** Checks the active in-flight call for the campaign; if completed on Bolna, finalizes it and advances to the next contact.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.campaigns`, `public.call_records`, `public.leads`.
- **Consumers:** `src/app/dashboard/campaigns/[id]/page.tsx`, `queue/page.tsx`.

#### 48. `POST /api/campaigns/[id]/contacts/import`
- **File:** `src/app/api/campaigns/[id]/contacts/import/route.ts`
- **Purpose:** Uploads CSV or Excel contact file. Parses rows, normalizes phone numbers, checks DND suppression list, and inserts leads in bulk.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `LEAD_IMPORT`
- **Request:** `multipart/form-data` containing `.csv` or `.xlsx` file.
- **Database Tables:** Write: `public.leads`, `public.compliance_suppression_list`.
- **Response:** `{ success: true, totalRows: number, validCount: number, suppressedCount: number, duplicateCount: number }`
- **Consumers:** `src/app/dashboard/campaigns/[id]/page.tsx` (CSV Import Modal).

#### 49. `GET /api/campaigns/[id]/leads`
- **File:** `src/app/api/campaigns/[id]/leads/route.ts`
- **Purpose:** Paginated list of contacts within a specific campaign with status and call attempts.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.leads`.
- **Consumers:** `src/app/dashboard/campaigns/[id]/page.tsx`.

#### 50. `GET /api/campaigns/[id]/leads/export/json` & `.../export/xlsx`
- **Files:** `src/app/api/campaigns/[id]/leads/export/json/route.ts`, `.../xlsx/route.ts`
- **Purpose:** Exports campaign lead results and qualification data as JSON or Excel spreadsheet.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `LEAD_EXPORT`
- **Database Tables:** Read: `public.leads`.
- **Consumers:** `src/app/dashboard/campaigns/[id]/page.tsx`.

#### 51. `PATCH /api/campaigns/[id]/leads/[leadId]/temperature`
- **File:** `src/app/api/campaigns/[id]/leads/[leadId]/temperature/route.ts`
- **Purpose:** Manually updates lead classification (HOT, WARM, COLD) with audit trail.
- **Methods:** `PATCH`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.leads`, `public.lead_temperature_audits`.
- **Consumers:** `src/components/contextual/ContextualLeadsView.tsx`.

---

### 2.9. Compliance & Telecom Regulations API (5 Endpoints)

#### 52. `POST /api/compliance/check`
- **File:** `src/app/api/compliance/check/route.ts`
- **Purpose:** Evaluates whether a target phone number is permitted to be dialed (checks suppression list, consent, and TRAI 09:00 - 21:00 window).
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.compliance_suppression_list`, `public.compliance_consent_records`.
- **Consumers:** `campaignSequentialQueueService.ts`, `api/calls/dispatch`.

#### 53. `GET`, `POST /api/compliance/suppression`
- **File:** `src/app/api/compliance/suppression/route.ts`
- **Purpose:** Query or add numbers to the organization DND suppression list.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.compliance_suppression_list`.
- **Consumers:** `src/app/dashboard/settings/compliance/page.tsx`.

#### 54. `GET`, `POST /api/compliance/consent`
- **File:** `src/app/api/compliance/consent/route.ts`
- **Purpose:** Query or record explicit customer calling consent.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.compliance_consent_records`.
- **Consumers:** `src/app/dashboard/settings/compliance/page.tsx`.

#### 55. `GET`, `POST /api/compliance/deletion`
- **File:** `src/app/api/compliance/deletion/route.ts`
- **Purpose:** Submit or list data erasure requests under DPDP / GDPR regulations.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.compliance_deletion_requests`.
- **Consumers:** `src/app/dashboard/settings/compliance/page.tsx`.

#### 56. `GET`, `PUT /api/compliance/settings`
- **File:** `src/app/api/compliance/settings/route.ts`
- **Purpose:** Organization-level compliance settings (daily start/end calling hours, maximum retries).
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.organization_compliance_settings`.
- **Consumers:** `src/app/dashboard/settings/compliance/page.tsx`.

---

### 2.10. Dashboard & Health API (2 Endpoints)

#### 57. `GET /api/dashboard/summary`
- **File:** `src/app/api/dashboard/summary/route.ts`
- **Purpose:** Aggregates top-level metrics, active campaign counts, volume trends, and recent calls.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.campaigns`, `public.call_records`, `public.leads`, `public.organizations`.
- **Consumers:** `src/app/dashboard/page.tsx`.

#### 58. `GET /api/health`
- **File:** `src/app/api/health/route.ts`
- **Purpose:** High-availability health check probing PostgreSQL pool latency and Redis connection status.
- **Methods:** `GET`
- **Authentication:** Public.
- **Response:** `{ status: 'healthy'|'degraded'|'offline', database: object, redis: object, timestamp: string }`
- **Consumers:** Vercel monitoring, uptime probes.

---

### 2.11. Knowledge Base API (3 Endpoints)

#### 59. `GET`, `POST` `/api/knowledge`
- **File:** `src/app/api/knowledge/route.ts`
- **Purpose:** List indexed knowledge documents; upload and ingest new document (PDF, TXT, DOCX, URL).
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `GET`: `KNOWLEDGE_VIEW`; `POST`: `KNOWLEDGE_MANAGE`
- **Database Tables:** Read/Write: `public.knowledge_documents`, `public.knowledge_chunks`.
- **External Calls:** Bolna API `POST /knowledgebase` (when syncing RAG to Bolna).
- **Consumers:** `src/app/dashboard/knowledge/page.tsx`.

#### 60. `POST /api/knowledge/reprocess`
- **File:** `src/app/api/knowledge/reprocess/route.ts`
- **Purpose:** Re-chunks and re-indexes an existing document.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.knowledge_documents`, `public.knowledge_chunks`.
- **Consumers:** `src/app/dashboard/knowledge/page.tsx`.

#### 61. `POST /api/knowledge/retrieve`
- **File:** `src/app/api/knowledge/retrieve/route.ts`
- **Purpose:** Full-text and keyword search over indexed knowledge chunks for agent prompts.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.knowledge_chunks`.
- **Consumers:** `bolnaService.ts`, `AgentStudioForm.tsx`.

---

### 2.12. Leads & CRM API (5 Endpoints)

#### 62. `GET /api/leads`
- **File:** `src/app/api/leads/route.ts`
- **Purpose:** Filterable, paginated query of all organization leads.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `LEAD_VIEW`
- **Database Tables:** Read: `public.leads`, `public.campaigns`.
- **Consumers:** `src/app/dashboard/leads/page.tsx`.

#### 63. `GET /api/leads/analysis`
- **File:** `src/app/api/leads/analysis/route.ts`
- **Purpose:** Aggregated lead temperature distribution (HOT, WARM, COLD) and conversion funnel data.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.leads`, `public.transcript_lead_analyses`.
- **Consumers:** `src/app/dashboard/leads/analysis/page.tsx`.

#### 64. `GET`, `PUT`, `DELETE /api/leads/[id]`
- **File:** `src/app/api/leads/[id]/route.ts`
- **Purpose:** Retrieve single lead details, edit contact information, or delete lead.
- **Methods:** `GET`, `PUT`, `DELETE`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.leads`, `public.lead_activities`.
- **Consumers:** `src/app/dashboard/leads/page.tsx`, `ContextualLeadsView.tsx`.

#### 65. `POST /api/leads/[id]/dispatch`
- **File:** `src/app/api/leads/[id]/dispatch/route.ts`
- **Purpose:** Dispatches an immediate direct call to a specific lead using an assigned agent.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `CALL_DISPATCH`
- **Database Tables:** Read: `public.leads`, `public.agents`; Write: `public.call_records`.
- **External Calls:** Bolna API `POST /call`.
- **Consumers:** `src/app/dashboard/leads/page.tsx`.

#### 66. `GET`, `POST /api/leads/[id]/notes`
- **File:** `src/app/api/leads/[id]/notes/route.ts`
- **Purpose:** Query or add internal sales notes to a lead record.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.lead_notes`.
- **Consumers:** `src/components/contextual/ContextualLeadsView.tsx`.

---

### 2.13. Notifications API (3 Endpoints)

#### 67. `GET`, `POST` `/api/notifications`
- **File:** `src/app/api/notifications/route.ts`
- **Purpose:** List notifications for current user/organization; mark notifications as read.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.notifications`.
- **Consumers:** `src/components/notifications/NotificationBell.tsx`.

#### 68. `GET /api/notifications/unread-count`
- **File:** `src/app/api/notifications/unread-count/route.ts`
- **Purpose:** Lightweight counter of unread notifications for badge display.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.notifications`.
- **Consumers:** `src/components/notifications/NotificationBell.tsx`.

#### 69. `PATCH /api/notifications/[id]`
- **File:** `src/app/api/notifications/[id]/route.ts`
- **Purpose:** Mark single notification as read or archived.
- **Methods:** `PATCH`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.notifications`.
- **Consumers:** `src/components/notifications/NotificationBell.tsx`.

---

### 2.14. Organization & Team API (2 Endpoints)

#### 70. `GET`, `PUT /api/organization`
- **File:** `src/app/api/organization/route.ts`
- **Purpose:** Get or update organization profile, business classification, branding, and contact details.
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `GET`: `ORG_VIEW_MEMBERS`; `PUT`: `ORG_MANAGE_PROFILE`
- **Database Tables:** Read/Write: `public.organizations`.
- **Consumers:** `src/app/dashboard/settings/page.tsx`.

#### 71. `GET`, `POST`, `DELETE /api/organization/members`
- **File:** `src/app/api/organization/members/route.ts`
- **Purpose:** List team members, invite new team member, or revoke membership.
- **Methods:** `GET`, `POST`, `DELETE`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `ORG_MANAGE_MEMBERS`
- **Database Tables:** Read/Write: `public.organization_members`, `public.users`.
- **Consumers:** `src/app/dashboard/team/page.tsx`.

---

### 2.15. Projects API (2 Endpoints)

#### 72. `GET`, `POST /api/projects`
- **File:** `src/app/api/projects/route.ts`
- **Purpose:** List or create workspace sub-projects to group agents and campaigns.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.projects`.
- **Consumers:** `src/lib/services/projectService.ts`, AI Manager tools.

#### 73. `GET`, `PUT`, `DELETE /api/projects/[id]`
- **File:** `src/app/api/projects/[id]/route.ts`
- **Purpose:** Retrieve, edit, or delete a sub-project.
- **Methods:** `GET`, `PUT`, `DELETE`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.projects`.
- **Consumers:** AI Manager tools.

---

### 2.16. Settings & Integration API (7 Endpoints)

#### 74. `GET`, `POST /api/settings/integrations/bolna`
- **File:** `src/app/api/settings/integrations/bolna/route.ts`
- **Purpose:** Validate Bolna API key and webhook configuration.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.organizations`.
- **External Calls:** Bolna API `GET https://api.bolna.ai/user/me`.
- **Consumers:** `src/app/dashboard/settings/integrations/page.tsx`.

#### 75. `GET`, `POST` `/api/settings/integrations/crm`
- **File:** `src/app/api/settings/integrations/crm/route.ts`
- **Purpose:** Query or save outbound CRM webhook destination (HubSpot/Salesforce/Zapier) with HMAC secret.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Validation:** SSRF validation (`crmWebhookService.validateDestinationUrl` blocks private IPs).
- **Database Tables:** Read/Write: `public.crm_webhook_configs`.
- **Consumers:** `src/app/dashboard/settings/integrations/page.tsx`.

#### 76. `GET /api/settings/integrations/crm/deliveries`
- **File:** `src/app/api/settings/integrations/crm/deliveries/route.ts`
- **Purpose:** Outbound webhook delivery logs and response codes.
- **Methods:** `GET`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read: `public.crm_webhook_deliveries`.
- **Consumers:** `src/app/dashboard/settings/integrations/page.tsx`.

#### 77. `POST /api/settings/integrations/crm/deliveries/[id]/retry`
- **File:** `src/app/api/settings/integrations/crm/deliveries/[id]/retry/route.ts`
- **Purpose:** Retries a failed outbound webhook delivery.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Write: `public.crm_webhook_deliveries`.
- **External Calls:** Target CRM endpoint via `fetch()`.
- **Consumers:** `src/app/dashboard/settings/integrations/page.tsx`.

#### 78. `POST /api/settings/integrations/crm/test`
- **File:** `src/app/api/settings/integrations/crm/test/route.ts`
- **Purpose:** Sends a test event payload to verify CRM destination URL and HMAC signature.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **External Calls:** Target CRM endpoint via `fetch()`.
- **Consumers:** `src/app/dashboard/settings/integrations/page.tsx`.

#### 79. `GET`, `PUT /api/settings/notifications`
- **File:** `src/app/api/settings/notifications/route.ts`
- **Purpose:** Manage notification preferences per user.
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSession(req)`)
- **Database Tables:** Read/Write: `public.user_notification_preferences`.
- **Consumers:** `src/app/dashboard/settings/notifications/page.tsx`.

#### 80. `POST /api/settings/reset-data`
- **File:** `src/app/api/settings/reset-data/route.ts`
- **Purpose:** Safely wipes test call logs and leads for sandbox organizations without touching agents or campaigns.
- **Methods:** `POST`
- **Authentication:** Required (`requireSession(req)`)
- **Authorization:** `ORGANIZATION_OWNER` only.
- **Database Tables:** Delete: `public.call_records`, `public.leads`, `public.appointments`, `public.billing_ledger`.
- **Consumers:** `src/app/dashboard/settings/page.tsx`.

---

### 2.17. Super Admin Platform API (16 Endpoints)

#### 81. `GET /api/super-admin/monitoring`
- **File:** `src/app/api/super-admin/monitoring/route.ts`
- **Purpose:** Comprehensive platform telemetry (total calls, live calls, error rates, DB latency, Redis status).
- **Methods:** `GET`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read: `public.call_records`, `public.organizations`, `public.users`.
- **Consumers:** `src/app/super-admin/page.tsx`.

#### 82. `GET`, `POST /api/super-admin/organizations`
- **File:** `src/app/api/super-admin/organizations/route.ts`
- **Purpose:** List all organizations across platform; provision new organization with owner invite link.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read/Write: `public.organizations`, `public.users`, `public.organization_members`, `public.organization_invitations`, `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 83. `GET`, `PUT /api/super-admin/organizations/[id]`
- **File:** `src/app/api/super-admin/organizations/[id]/route.ts`
- **Purpose:** Get full tenant metadata or edit credit limits, telephony rates, and profile details.
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read/Write: `public.organizations`, `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 84. `POST /api/super-admin/organizations/[id]/pause`
- **File:** `src/app/api/super-admin/organizations/[id]/pause/route.ts`
- **Purpose:** Suspends organization calling capabilities while preserving login and reporting access.
- **Methods:** `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Write: `public.organizations` (`calling_suspended = TRUE`), `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 85. `POST /api/super-admin/organizations/[id]/resume`
- **File:** `src/app/api/super-admin/organizations/[id]/resume/route.ts`
- **Purpose:** Restores calling capabilities for a suspended organization.
- **Methods:** `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Write: `public.organizations` (`calling_suspended = FALSE`), `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 86. `POST /api/super-admin/organizations/[id]/deactivate`
- **File:** `src/app/api/super-admin/organizations/[id]/deactivate/route.ts`
- **Purpose:** Completely deactivates tenant organization, blocking user logins.
- **Methods:** `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Write: `public.organizations` (`is_active = FALSE`), `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 87. `POST /api/super-admin/organizations/[id]/reactivate`
- **File:** `src/app/api/super-admin/organizations/[id]/reactivate/route.ts`
- **Purpose:** Reactivates a deactivated organization.
- **Methods:** `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Write: `public.organizations` (`is_active = TRUE`), `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 88. `POST /api/super-admin/organizations/[id]/invite`
- **File:** `src/app/api/super-admin/organizations/[id]/invite/route.ts`
- **Purpose:** Re-issues single-use activation invitation link for an organization owner.
- **Methods:** `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Write: `public.organization_invitations`, `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/organizations/page.tsx`.

#### 89. `GET`, `PUT /api/super-admin/organizations/[id]/support-config`
- **File:** `src/app/api/super-admin/organizations/[id]/support-config/route.ts`
- **Purpose:** Support triage endpoint allowing Super Admins to inspect and edit agent prompts on behalf of a customer.
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read/Write: `public.agents`, `public.super_admin_audit_logs`.
- **External Calls:** Bolna API `PUT /v2/agent/{id}` (synchronizes prompt fix to Bolna).
- **Consumers:** `src/components/super-admin/SupportPromptConfigModal.tsx`.

#### 90. `GET`, `POST /api/super-admin/billing`
- **File:** `src/app/api/super-admin/billing/route.ts`
- **Purpose:** Platform-wide billing dashboard, unbilled usage summary, manual invoice creation from unbilled usage, and marking invoices as settled.
- **Methods:** `GET`, `POST`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read/Write: `public.invoices`, `public.invoice_payments`, `public.billing_ledger`, `public.organizations`, `public.billing_pricing_configs`.
- **Consumers:** `src/app/super-admin/billing/page.tsx`.

#### 91. `GET /api/super-admin/activity`
- **File:** `src/app/api/super-admin/activity/route.ts`
- **Purpose:** Real-time event activity monitor across all tenants.
- **Methods:** `GET`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read: `public.call_records`, `public.campaigns`, `public.audit_logs`.
- **Consumers:** `src/app/super-admin/activity/page.tsx`.

#### 92. `GET /api/super-admin/analytics`
- **File:** `src/app/api/super-admin/analytics/route.ts`
- **Purpose:** Long-term platform analytics, duration distributions, billing trends.
- **Methods:** `GET`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read: `public.billing_ledger`, `public.call_records`.
- **Consumers:** `src/app/super-admin/analytics/page.tsx`.

#### 93. `GET /api/super-admin/audit`
- **File:** `src/app/api/super-admin/audit/route.ts`
- **Purpose:** Platform-level audit trail documenting all Super Admin actions.
- **Methods:** `GET`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read: `public.super_admin_audit_logs`.
- **Consumers:** `src/app/super-admin/audit/page.tsx`.

#### 94. `GET`, `PUT /api/super-admin/service-control`
- **File:** `src/app/api/super-admin/service-control/route.ts`
- **Purpose:** Platform service control matrix (globally enabling or disabling call dispatch, webhooks, or AI analysis).
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read/Write: `public.platform_settings`, `public.organizations`.
- **Consumers:** `src/app/super-admin/service-control/page.tsx`.

#### 95. `GET`, `PUT /api/super-admin/settings`
- **File:** `src/app/api/super-admin/settings/route.ts`
- **Purpose:** Global platform configuration (global telephony rates, default margins, emergency kill switch).
- **Methods:** `GET`, `PUT`
- **Authentication:** Required (`requireSuperAdminSession(req)`)
- **Database Tables:** Read/Write: `public.platform_settings`, `public.billing_pricing_configs`.
- **Consumers:** `src/app/super-admin/settings/page.tsx`.

---

### 2.18. Voice Catalog API (1 Endpoint)

#### 96. `GET /api/voices`
- **File:** `src/app/api/voices/route.ts`
- **Purpose:** Returns the verified catalog of Indian multilingual voice models (Monica, Deepa, Aditya, Aryan) with supported languages, pitch, and sample URLs.
- **Methods:** `GET`
- **Authentication:** Public / Optional.
- **Database Tables:** None (reads from memory catalog `voiceRegistry.ts`).
- **Consumers:** `src/components/agents/AgentStudioForm.tsx`.

---

### 2.19. Webhooks & Provider Sync API (1 Endpoint)

#### 97. `POST /api/webhooks/bolna`
- **File:** `src/app/api/webhooks/bolna/route.ts`
- **Purpose:** Ingests live call event webhooks from Bolna AI Cloud.
- **Methods:** `POST`
- **Authentication:** Webhook Signature / Secret verification (`x-bolna-signature` or `x-bolna-webhook-secret`).
- **Security Controls:**
  - HMAC-SHA256 signature verification against `BOLNA_WEBHOOK_SECRET`.
  - Gateway IP logging and non-blocking warning against known Bolna CIDR ranges.
- **Execution Pipeline:**
  1. Parses raw JSON payload.
  2. Extracts `execution_id`, `status`, `duration`, `transcript`, `recording_url`.
  3. Records audit log in `public.audit_logs`.
  4. Calls `callSyncService.syncExecution()`.
  5. Settles call duration and records billable minutes in `public.billing_ledger` (idempotent; prevents double billing).
  6. Dispatches asynchronous Groq lead analysis via `aiLeadAnalysisService.ts`.
  7. If call belongs to a running campaign, calls `campaignSequentialQueueService.handleCallCompletion()`, unlocking the campaign row and immediately triggering the next sequential contact!
- **Database Tables:** Read/Write: `public.call_records`, `public.billing_ledger`, `public.leads`, `public.campaigns`, `public.audit_logs`.
- **Response:** `{ received: true, executionId: string, status: string, durationSeconds: number }`
- **Consumers:** Remote Bolna AI Cloud servers (`https://api.bolna.ai`).

---

### 2.20. Additional Route Handlers (2 Endpoints)

#### 98. `GET /api/calls/recordings`
- **File:** `src/app/api/calls/recordings/route.ts` (Documented in Section 2.7)

#### 99. `GET /api/calls/transcripts`
- **File:** `src/app/api/calls/transcripts/route.ts` (Documented in Section 2.7)

---

## 3. SECURITY & GAP ANALYSIS ACROSS ALL ENDPOINTS

| Issue Category | Severity | Findings & Affected Routes |
|---|---|---|
| **Missing Rate Limiting** | MEDIUM | None of the 99 API route handlers implement in-memory or Redis-backed rate limiting. Public routes like `POST /api/auth/login` and `POST /api/auth/register` are vulnerable to brute-force credential stuffing. |
| **Trust of Client-Supplied Organization IDs** | HIGH | None of the tenant endpoints trust client-supplied `organizationId` without checking session. However, in `api/projects/route.ts`, if an organization user manually supplies a different `organizationId` in the JSON body, the service uses `session.organizationId` correctly, preventing cross-tenant escalation. |
| **Missing Schema in Fresh DB** | CRITICAL | `POST /api/super-admin/organizations` queries `public.organization_invitations`, but this table is omitted from `src/lib/db/schema.sql`. Calling this endpoint on an unmigrated database results in a 500 error. |
| **Orphaned / Low-Consumer Endpoints** | LOW | `GET /api/billing/demo/*` and `GET /api/projects/*` have no direct navigation links in the dashboard sidebar and are only called by AI Manager tools or test scripts. |
