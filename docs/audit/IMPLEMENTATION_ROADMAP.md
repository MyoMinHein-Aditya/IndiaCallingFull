# INDIA CALLING — MASTER IMPLEMENTATION ROADMAP
## Phased Engineering Milestones: From Reverse Engineered Blueprint to Enterprise Production

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Next.js Platform  

---

## 1. Roadmap Overview & Milestones

The roadmap organizes platform implementation into 10 structured phases (Phase 0 through Phase 9), prioritizing critical billing corrections and core agent parity before advanced capabilities.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      IMPLEMENTATION MILESTONES                          │
│                                                                         │
│  Phase 0: Baseline & Postpaid Billing Remediation ────────────► [P0]    │
│  Phase 1: Dynamic Agent Studio Tabs & Versioning ─────────────► [P0]    │
│  Phase 2: Multi-Provider Model Catalog & Telephony ───────────► [P0]    │
│  Phase 3: Telephony & Telecom Compliance Engine ──────────────► [P1]    │
│  Phase 4: Post-Call Extractions & Webhook Processing ─────────► [P0]    │
│  Phase 5: Inbound Calling & IVR Flows ────────────────────────► [P1]    │
│  Phase 6: Knowledge Base & RAG Pipeline ──────────────────────► [P1]    │
│  Phase 7: Real-Time WebRTC Call Preview ──────────────────────► [P2]    │
│  Phase 8: Postpaid Invoicing Engine & Billing Automation ─────► [P0]    │
│  Phase 9: End-to-End Hardening, Security & Verification ──────► [P0]    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Detailed Phase Specifications

### Phase 0: Baseline & Postpaid Billing Remediation (P0 — Immediate)
- **Objective:** Eliminate all residual prepaid wallet requirements (`Insufficient balance (₹0.00)...`). Establish the postpaid usage accumulation pattern.
- **Tasks:**
  1. Remove `balance < minRequired` guards from test call, campaign dispatch, and manual calling route handlers.
  2. Implement `verifyOrganizationCallingAccess()` checking only for overdue unpaid invoices or hard credit limits.
  3. Update `src/app/api/webhooks/bolna/route.ts` to log call charges to `unbilled_usage_inr` rather than decrementing a prepaid balance.
  4. Redesign `/dashboard/billing` and `/dashboard/billing/invoices` into a true Postpaid Pay-As-You-Go dashboard displaying active cycle usage, credit limit, and official GST tax invoices.
- **Verification Criteria:** Test call executes with ₹0.00 wallet balance; usage records in unbilled ledger.

---

### Phase 1: Dynamic Agent Studio Tabs & Versioning (P0)
- **Objective:** Match all 7 Bolna Studio configuration tabs and implement the November 2026 Versioning API.
- **Tasks:**
  1. Build multi-tab Studio UI: Agent Details, Intelligence, Audio/Voices, Languages, Calling/Guardrails, Engine, Tools, and Extractions.
  2. Integrate dynamic variable builder for personalized greetings (`{{customer_name}}`, `{{project_name}}`).
  3. Integrate Bolna v2 Versioning API (`POST /v2/agent/{id}/versions`, `POST .../set_current`).
  4. Enable version-pinned test calling via `agent_version_id`.
- **Verification Criteria:** Agent edits save to `agent_versions`; test calls run on specific version snapshots without affecting live campaign bot.

---

### Phase 2: Multi-Provider Model Catalog & Telephony (P0)
- **Objective:** Expose the complete November 2026 model catalog in India Calling UI.
- **Tasks:**
  1. Add AWS Bedrock Mumbai (`bedrock/gpt-5.6-luna`) for domestic Indian data residency.
  2. Add Sarvam 105B Chat (`sarvam-105b-conversations`) for 10 native Indian languages.
  3. Add Soniox v6 (`stt-rt-v6`) real-time transcriber.
  4. Expose ElevenLabs `extra_body` configuration for speech modulation.
  5. Add Plivo and Exotel provider credential configurations.
- **Verification Criteria:** Agent sync payload correctly constructs nested `tools_config` matching chosen provider options.

---

### Phase 3: Telephony & Telecom Compliance Engine (P1)
- **Objective:** Guarantee automated compliance with TRAI regulations and DND restrictions.
- **Tasks:**
  1. Implement strict E.164 phone normalization for Indian mobile prefixes.
  2. Enforce TRAI calling window: promotional calls restricted between 09:00 AM and 09:00 PM IST.
  3. Integrate organization DND scrubbing check before dialing.
- **Verification Criteria:** Attempting to launch a sales campaign at 10:00 PM IST returns an informative compliance scheduling notice.

---

### Phase 4: Post-Call Extractions & Webhook Processing (P0)
- **Objective:** Reliably process call completions, compute verified durations, and extract lead insights.
- **Tasks:**
  1. Whitelist Bolna egress IPs (`13.203.39.153`, `13.126.9.249`, `13.202.133.53`).
  2. Implement state machine ignoring `call-disconnected` (duration 0) and finalizing on `completed`.
  3. Extract structured JSON data (qualification, budget, visit dates) and update lead records.
  4. Ingest and persist dual-channel call recording URLs and full transcripts.
- **Verification Criteria:** Webhook payload updates call record with exact duration, cost, and extracted fields.

---

### Phase 5: Inbound Calling & IVR Flows (P1)
- **Objective:** Enable agents to answer incoming calls and identify callers dynamically.
- **Tasks:**
  1. Map purchased phone numbers to designated inbound agents.
  2. Implement caller ID lookup against existing leads database.
  3. Inject caller profile into `user_data` before answering.
- **Verification Criteria:** Incoming call immediately triggers agent greeting personalized with caller's name.

---

### Phase 6: Knowledge Base & RAG Pipeline (P1)
- **Objective:** Ground agent responses in organization-specific PDFs, brochures, and FAQs.
- **Tasks:**
  1. Implement document upload and text extraction pipeline (`knowledge_documents`).
  2. Build semantic search or inject summarized knowledge context into system prompt.
- **Verification Criteria:** Agent correctly answers questions about proprietary brochure pricing.

---

### Phase 7: Real-Time WebRTC Call Preview (P2)
- **Objective:** Enable operators to test talk to agents directly inside the browser using Bolna's Web Call SDK.
- **Tasks:**
  1. Integrate WebCall component with mic permissions.
  2. Establish WebRTC media stream to Bolna agent session.
- **Verification Criteria:** Operator speaks into laptop microphone and hears AI voice responses in real time.

---

### Phase 8: Postpaid Invoicing Engine & Billing Automation (P0)
- **Objective:** Automate weekly/monthly invoice generation, GST computation, and overdue enforcement.
- **Tasks:**
  1. Create automated cron / route handler to close billing cycles and issue invoices.
  2. Compute 18% GST (CGST/SGST or IGST) and generate downloadable PDF receipts.
  3. Implement payment settlement route updating invoice status to `PAID`.
  4. Automatically restore calling access upon invoice payment.
- **Verification Criteria:** Invoicing job aggregates unbilled calls, produces `INV-202611-0001`, and marks records `INVOICED`.

---

### Phase 9: End-to-End Hardening, Security & Load Testing (P0)
- **Objective:** Verify tenant isolation, load tolerance, and fault recovery.
- **Tasks:**
  1. Run comprehensive Anti-IDOR automated test suite.
  2. Simulate high-concurrency batch dispatch (50 concurrent calls).
  3. Audit error boundaries and logging.
- **Verification Criteria:** 100% of test suites pass; zero cross-tenant leaks.
