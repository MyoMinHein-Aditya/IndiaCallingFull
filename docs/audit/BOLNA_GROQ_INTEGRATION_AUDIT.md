# INDIA CALLING — BOLNA & GROQ DEEP TECHNICAL AUDIT

**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Repository:** India Calling v2.0 (`Indiacallingversion2`)  
**Core Voice Engine:** Bolna AI Cloud Platform (`https://api.bolna.ai`)  
**Core AI Intelligence Engine:** Groq API (`openai/gpt-oss-20b`)  

---

## 1. BOLNA VOICE AI INTEGRATION DEEP DIVE

### 1.1. Architecture & Provider Separation
Bolna is the external conversational voice engine that powers all telephony calls in India Calling.
- **Provider Role:** Bolna handles live audio streaming, Automatic Speech Recognition (ASR), Text-to-Speech (TTS), Telephony PSTN termination, and Real-Time LLM dialogue turns during the phone call.
- **Strict Boundary:** Bolna Voice Engine is completely decoupled from the internal Groq AI Manager. Groq API keys and configurations are **never** transmitted to Bolna. Bolna calls run on configured Azure OpenAI / Bolna Cloud models (e.g. GPT-4.1 mini).

---

### 1.2. Bolna API Client Implementation (`src/lib/services/bolnaService.ts`)

#### Client Configuration
- **Base URL:** `process.env.BOLNA_BASE_URL || 'https://api.bolna.ai'`
- **Authentication Header:** `Authorization: Bearer bn-...` (`process.env.BOLNA_API_KEY`)
- **Webhook Delivery URL Resolution:**
  1. `process.env.BOLNA_WEBHOOK_URL` (highest priority if using tunneling or custom domain)
  2. `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/api/webhooks/bolna`
  3. `https://${process.env.VERCEL_URL}/api/webhooks/bolna`
  4. Localhost guard: Throws descriptive warning in development if a local URL (`localhost:3000`) is configured without a public tunnel.

#### Complete Bolna API Endpoint Inventory

| India Calling Function | Bolna HTTP Endpoint | Method | Payload / Parameters | Purpose |
|---|---|---|---|---|
| `getAccountInfo()` | `/user/me` | `GET` | None | Validates API key and fetches account quotas |
| `getAgentFromBolna(id)` | `/v2/agent/{id}` | `GET` | Path `id` | Fetches live agent JSON from Bolna Cloud |
| `createAgentOnBolna(data)` | `/v2/agent` | `POST` | Agent JSON payload | Provisions new voice agent on Bolna |
| `updateAgentOnBolna(id, data)` | `/v2/agent/{id}` | `PUT` | Agent JSON payload | Updates agent configuration and prompt |
| `deleteAgentFromBolna(id)` | `/v2/agent/{id}` | `DELETE`| Path `id` | Deletes agent on Bolna |
| `dispatchCall(params)` | `/call` | `POST` | `{ agent_id, recipient_phone_number, user_data }` | Initiates outbound PSTN call |
| `getExecution(id)` | `/executions/{id}` | `GET` | Path `id` | Polls call status, duration, recording, and transcript |
| `createKnowledgeBaseOnBolna(name, text)` | `/knowledgebase` | `POST` | `{ name, content }` | Uploads RAG knowledge document |
| `deleteKnowledgeBaseOnBolna(ragId)` | `/knowledgebase/{id}` | `DELETE`| Path `ragId` | Deletes RAG knowledgebase on Bolna |

---

### 1.3. Agent Configuration & Prompt Compilation Engine

#### 1. Strict Separation of Welcome Message & System Prompt
Earlier iterations suffered from an issue where welcome messages were concatenated into the master prompt, causing the agent to repeat the greeting mid-call or remain silent on connect.
- **Code Fix in `buildBolnaAgentPayload` (Lines 385-415):**
  - Outbound welcome message is resolved separately into `rawWelcome`.
  - Placeholders (`{{business_name}}`, `{{company}}`) are interpolated.
  - The resulting string is passed **exclusively** to Bolna's top-level `welcome_message` field.
  - It is **never** prepended to the system prompt.

#### 2. Strict Separation of Closing / Hangup Message
- **Code Fix in `buildBolnaAgentPayload` (Lines 417-428):**
  - Hangup message is resolved separately from `hangup_message`.
  - It is injected as a dedicated `# MANDATORY CLOSING & HANGUP PROTOCOL` section instructing the LLM:
    1. Speak the closing message aloud ONCE.
    2. Do NOT say goodbye before speaking the closing message.
    3. Immediately invoke the `hangup_call` function tool.

#### 3. 7-Tab Canvas Prompt Compiler (`compileCanvasToSystemPrompt`)
Compiles 11 modular sections into a single markdown instruction set:
1. `# 1. IDENTITY AND DEMEANOUR` (Role, organization, tone, language)
2. `# 2. CONVERSATION STARTER`
3. `# 3. CONVERSATION FLOW` (Stage 1 to Stage 5 conversational roadmap)
4. `# 4. BUSINESS RULES` (Pricing disclosures, refund terms, office hours)
5. `# 5. KNOWLEDGE AND INFORMATION` (Injected chunks from Knowledge Base)
6. `# 6. QUALIFICATION INSTRUCTIONS` (Budget, timeline, decision maker checks)
7. `# 7. GUARDRAILS` (Competitor non-disclosure, hallucination prevention)
8. `# 8. INDIAN CALLING ETIQUETTE & CONVERSATIONAL RULES`
9. `# 9. PHONETIC PRONUNCIATION INSTRUCTIONS` (Respelling city names, numbers in words)
10. `# MANDATORY FIRST-TURN & CONVERSATION START RULE` (Silence breaking on connect)
11. `# MANDATORY LIVE CALL TRANSFER & HUMAN ESCALATION PROTOCOL`

#### 4. Live Call Transfer Protocol
When `transfer_enabled` is true, the compiler arms live transfer with a strict 3-step escalation protocol:
- **Trigger Conditions:** Caller asks for sales ("मुझे सेल्स टीम से बात करनी है"), manager ("Connect to manager"), or insists on a human ("किसी इंसान से बात करवाओ").
- **Step 1:** Speak the configured spoken announcement: *"बिल्कुल जी! मैं आपकी कॉल कनेक्ट करवा रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।"*
- **Step 2:** Immediately invoke function tool `transfer_call` with `{ reason }`.
- **Step 3:** If destination is busy or unanswered, polite fallback: *"माफ़ी चाहती हूँ, इस समय हमारे विशेषज्ञ उपलब्ध नहीं हैं..."*

---

### 1.4. Bolna Webhook Intake & Call Synchronization Pipeline

```mermaid
sequenceDiagram
    participant Bolna as Bolna AI Cloud
    participant Webhook as /api/webhooks/bolna
    participant Sync as CallSyncService
    participant DB as PostgreSQL
    participant AI as Groq (aiLeadAnalysis)
    participant Queue as CampaignSequentialQueue

    Bolna->>Webhook: POST /api/webhooks/bolna (payload + HMAC header)
    Webhook->>Webhook: Verify HMAC-SHA256 signature
    Webhook->>DB: Log delivery to audit_logs
    Webhook->>Sync: syncExecution(executionId, payload)
    Sync->>DB: Update call_records (status, duration, transcript, recording)
    Sync->>DB: Record billable minutes in billing_ledger (idempotent)
    Sync-->>AI: Asynchronously trigger Groq transcript analysis
    alt Call belongs to Running Campaign
        Sync->>Queue: handleCallCompletion(callRecordId, campaignId, status)
        Queue->>DB: Unlock campaign row
        Queue->>Queue: dispatchNextSequentialLead()
    end
    Sync-->>Webhook: Return sync confirmation
    Webhook-->>Bolna: HTTP 200 OK
```

#### Security & Signature Verification (`/api/webhooks/bolna`)
1. **HMAC Signature:** Checks `x-bolna-signature` header using `crypto.createHmac('sha256', BOLNA_WEBHOOK_SECRET)`. Uses `crypto.timingSafeEqual()` to prevent timing attacks.
2. **Secret Header Fallback:** Also supports `x-bolna-webhook-secret` or `Authorization: Bearer ...`.
3. **Gateway IP Tracking:** Logs origin IP and cross-references against `BOLNA_GATEWAY_IPS` (`52.204.0.0/16`, `3.208.0.0/16`, etc.) with non-blocking warnings.

---

## 2. GROQ AI ANALYSIS & LEAD INTELLIGENCE AUDIT

### 2.1. Model Selection & Deprecation Safeguards
- **Primary Model:** `openai/gpt-oss-20b` (configured in `src/lib/config/aiManagerConfig.ts`).
- **Deprecation Guard:** `aiManagerConfig.ts` line 54 explicitly detects and overrides `llama-3.3-70b-versatile` if supplied, printing a warning that it has been deprecated on the Groq developer tier.
- **Base URL:** `https://api.groq.com/openai/v1`.
- **Key Resolution Hierarchy:**
  1. `GROQ_AI_MANAGER_API_KEY` (dedicated AI Manager key)
  2. `GROQ_API_KEY` (legacy fallback)

---

### 2.2. Post-Call Analysis Pipeline (`src/lib/services/aiLeadAnalysisService.ts`)

#### Execution Lifecycle
1. Triggered asynchronously upon call completion from `callSyncService.ts` or on-demand via `POST /api/calls/[id]/analyze`.
2. Verifies call status and transcript sufficiency:
   - If call status is not `COMPLETED`/`CONNECTED` or transcript is under 25 characters, it **skips calling Groq** to avoid hallucinations.
   - Immediately records: `lead_temperature = 'INSUFFICIENT INFORMATION'`, `lead_qualified = false`, `confidence = 0.0`.
3. If transcript length >= 25 characters and call connected, formats prompt and calls Groq with JSON Mode enabled (`response_format: { type: 'json_object' }`).

#### Transcript Truncation Analysis (Forensic Finding)
In `aiLeadAnalysisService.ts` lines 206-212:
```typescript
// Intelligent chunking / trimming for large transcripts (> 6000 chars)
let processedTranscript = transcript;
if (transcript.length > 6000) {
  const startPortion = transcript.slice(0, 2500);
  const endPortion = transcript.slice(-3500);
  processedTranscript = `${startPortion}\n\n... [middle dialogue truncated for token bounds] ...\n\n${endPortion}`;
}
```
- **Finding:** Any call transcript longer than **6,000 characters** (typically calls exceeding 8–10 minutes) has its **middle dialogue truncated**.
- **Impact:** The beginning (greeting and initial pitch) and end (closing and commitments) are preserved, but mid-call negotiations or objections may be lost to the AI analysis engine.

#### Output Persistence & Lead Classification
Groq produces structured JSON conforming to `StructuredAiLeadAnalysis`:
- `comprehensive_paragraph`: 4 to 8 sentence cohesive narrative summary of the call.
- `classification`: Strictly one of `HOT`, `WARM`, `COLD`, or `INSUFFICIENT INFORMATION`.
- `classification_reasoning`: 1-2 sentence justification.
- `customer_sentiment`: `POSITIVE`, `NEUTRAL`, `NEGATIVE`, or `MIXED`.
- `detected_intent`: Concise phrase (e.g. *"Residential Plot Investment Inquiry"*).
- Persisted in:
  1. `public.transcript_lead_analyses`: Full raw LLM output, structured JSON, confidence score.
  2. `public.leads`: Synchronizes `lead_temperature`, `ai_analysis`, `recommended_next_action`.

---

### 2.3. Bounded Retry & Deterministic Local Fallback (`groqService.ts`)

#### Bounded Retry Matrix
- **Transient 429 (Rate Limits):** Exponential backoff with jitter (`Math.pow(2, attempt) * 1000 + random`), up to 2 retries.
- **Transient 5xx (Server Errors):** Linear backoff, up to 2 retries.
- **Fatal 400 / 401 / 403 / 404:** Fails fast without retries; invokes deterministic local fallback.

#### Deterministic Local Fallback Parser
If Groq is completely unavailable or quota is exhausted, `groqService.localDeterministicFallback` parses user messages using a deterministic regex/keyword parser. It extracts tool names (e.g. `get_agents`, `create_campaign`, `get_call_transcript`), returns valid structured responses with `engine: 'local'`, `isFallback: true`, and prevents UI crash.

---

## 3. AUDIT SUMMARY: INTEGRATION RISKS & VERIFICATION STATUS

| Integration Component | Code Status | Runtime Requirement | Verified Risk |
|---|---|---|---|
| **Bolna Agent Provisioning** | IMPLEMENTED | Active `BOLNA_API_KEY` | Low. Two-way parity diff is robust. |
| **Bolna PSTN Call Dispatch** | IMPLEMENTED | Funded Bolna balance | Medium. Trial accounts block unverified phone numbers. |
| **Bolna Webhook Signature** | IMPLEMENTED | `BOLNA_WEBHOOK_SECRET` | Low. Timing-safe HMAC check verified. |
| **Sequential Queue Gate** | IMPLEMENTED | PostgreSQL row locks | Low. Checked in acceptance tests. |
| **Groq Model Selection** | IMPLEMENTED | Active Groq key | Low. Corrected to `openai/gpt-oss-20b`. |
| **Groq Transcript Truncation** | IMPLEMENTED | Transcripts > 6000 chars | High. Mid-call conversation data loss on long calls. |
| **Deterministic Fallback** | IMPLEMENTED | Local Node.js engine | Low. Prevents application crash when Groq is 429. |
