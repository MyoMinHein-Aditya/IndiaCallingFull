# INDIA CALLING — MASTER BOLNA REVERSE ENGINEERING AUDIT & EXECUTIVE BLUEPRINT SUMMARY

**Document Version:** 2.0  
**Date:** November 2026  
**Author:** Principal Software Architect, Voice AI Integration Specialist & Security Lead  
**Classification:** Proprietary Architecture Blueprint  

---

## 1. Executive Summary

This technical audit and implementation blueprint provides the definitive engineering foundation for **India Calling**, a multi-tenant, postpaid, usage-based Voice AI Calling SaaS platform.

India Calling leverages Bolna AI as its external voice execution runtime while maintaining complete sovereignty over customer relationship management, multi-tenant isolation, telephony compliance (TRAI/DLT), prompt engineering, dynamic lead qualification, and a **True Postpaid Pay-As-You-Go Billing Model**.

All systems are engineered **strictly within the Next.js 15 App Router architecture** (TypeScript, React Server/Client Components, Route Handlers, PostgreSQL, and Redis), completely prohibiting foreign secondary backends such as Spring Boot, Express, NestJS, or Python.

---

## 2. Key Technical Discoveries & Reverse Engineering Insights

1. **Cascaded Pipeline Dominance:**  
   The modular chain (**Transcriber $\rightarrow$ LLM $\rightarrow$ Synthesizer**) provides the highest reliability and lowest latency for enterprise calling in India. It enables pairing Deepgram/Soniox (for high-accuracy Indian English and regional accents) with Bedrock/Sarvam (for in-country reasoning and native Indian language dialogue) and ElevenLabs/Sarvam (for ultra-natural voice prosody).
2. **November 2026 Platform Releases Ingested:**
   - **Agent Versions API (`/v2/agent/{id}/versions`):** Enables creating immutable version snapshots, staging test calls against specific `agent_version_id`s, and promoting versions to production with zero downtime or campaign disruption.
   - **In-Country Indian Data Residency:** AWS Bedrock `bedrock/gpt-5.6-luna` hosted directly in the AWS India (Mumbai) region allows BFSI, healthcare, and enterprise tenants to keep reasoning data strictly within Indian borders.
   - **Sarvam 105B Chat (`sarvam-105b-conversations`):** Conversational LLM natively trained on 10 Indian regional languages + code-mixed Hinglish with a 32K context window.
   - **Soniox v6 Real-Time Transcriber (`stt-rt-v6`):** Benchmark speech recognition for 11 Indian languages.
   - **TTS Extra Request Params (`extra_body`):** Custom delivery parameters (speed, emotion, accent nuances) passed directly to synthesis engines.
3. **Webhook Lifecycle Protocol:**  
   Bolna delivers multi-stage webhooks: `queued` $\rightarrow$ `in-progress` $\rightarrow$ `call-disconnected` $\rightarrow$ `completed`.  
   *Critical Finding:* `call-disconnected` arrives with `conversation_duration: 0` before media compilation completes. India Calling's webhook processing pipeline strictly triggers financial calculations and qualification updates only upon the final `completed` event.
4. **Postpaid Billing Imperative:**  
   The application's previous prepaid wallet recharge logic (`Insufficient balance (₹0.00)...`) was contrary to enterprise SaaS expectations. Customers do not pre-fund wallets; they accumulate usage at **₹3.50 per billable minute** across weekly or monthly billing cycles, receiving itemized GST tax invoices.

---

## 3. Master Deliverables Index

The complete audit suite comprises ten in-depth engineering specifications:

| Document | Primary Focus | File Path |
| :--- | :--- | :--- |
| **1. Feature Audit** | Deep technical breakdown of Pillars 1–7, Versioning, and execution pipelines | [`docs/audit/BOLNA_FEATURE_AUDIT.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/BOLNA_FEATURE_AUDIT.md) |
| **2. Provider & Model Catalog** | Multi-provider matrix for LLMs, TTS voices, STT transcribers, and telephony carriers | [`docs/audit/PROVIDER_MODEL_CATALOG.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/PROVIDER_MODEL_CATALOG.md) |
| **3. API Compatibility** | Full REST API contracts, endpoints, schemas, headers, and error codes | [`docs/audit/BOLNA_API_COMPATIBILITY.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/BOLNA_API_COMPATIBILITY.md) |
| **4. Configuration Schema** | Canonical JSON Schema and database-to-Bolna bidirectional mapping | [`docs/audit/AGENT_CONFIGURATION_SCHEMA.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/AGENT_CONFIGURATION_SCHEMA.md) |
| **5. Feature Parity Matrix** | Bolna vs India Calling capability gap analysis, UI routes, and test specs | [`docs/audit/FEATURE_PARITY_MATRIX.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/FEATURE_PARITY_MATRIX.md) |
| **6. Billing Architecture** | Postpaid Pay-As-You-Go specification, margin breakdown, invoicing cycles & governance | [`docs/audit/BILLING_ARCHITECTURE.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/BILLING_ARCHITECTURE.md) |
| **7. Security Threat Model** | STRIDE threat matrix, tenant boundary enforcement, Anti-IDOR, and toll fraud defenses | [`docs/audit/SECURITY_THREAT_MODEL.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/SECURITY_THREAT_MODEL.md) |
| **8. Next.js Architecture** | Full-stack App Router architecture, PostgreSQL pooling, and Redis caching standards | [`docs/audit/NEXTJS_ARCHITECTURE.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/NEXTJS_ARCHITECTURE.md) |
| **9. Implementation Roadmap** | Phased execution plan spanning Phase 0 through Phase 9 | [`docs/audit/IMPLEMENTATION_ROADMAP.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/IMPLEMENTATION_ROADMAP.md) |
| **10. Audit Summary** | Executive briefing, technical discoveries, and immediate execution directives | [`docs/audit/AUDIT_SUMMARY.md`](file:///d:/Coading%20World/Internship/Indiacallingversion2/docs/audit/AUDIT_SUMMARY.md) |

---

## 4. Technical Risks & Mitigations

| Identified Risk | Severity | Technical Impact | Engineering Mitigation |
| :--- | :--- | :--- | :--- |
| **Early Webhook Finalization** | High | Prematurely charging tenant or recording zero duration based on `call-disconnected`. | Webhook handler checks `if (status !== 'completed' && !isTerminalFailure(status)) return 200;` and defers final billing until `completed` arrives. |
| **Toll Fraud & Infinite Calls** | Critical | Runaway call durations consuming excessive telephony minutes. | Bolna `task_config.call_terminate` strictly configured to 600s (10 min) and `hangup_after_silence` to 10s. E.164 phone validation blocks international prefixes. |
| **IDOR Cross-Tenant Leakage** | Critical | Malicious tenant accesses another tenant's private agents or call recordings. | Mandatory `organization_id` foreign key checks in every database query, verified via server-side session cookies (`requireSession()`). |
| **Prepaid Wallet Regression** | High | Blocking active calls when balance is ₹0.00. | All pre-call wallet balance gates removed. System checks exclusively for overdue invoices past grace period (`due_date`). |

---

## 5. Immediate Next Directives

1. **Execute Phase 0 Remediation:**
   - Remove `balance < minRequired` checks in `/api/agents/[id]/test-call`, `/api/campaigns/[id]/start`, and `/api/calls/dispatch`.
   - Update `/api/webhooks/bolna` to accumulate `unbilled_usage_inr` and mark call records `UNBILLED`.
   - Build `/api/billing/invoices` and update the Billing UI into a true Postpaid Pay-As-You-Go portal.
2. **Execute Phase 1 & 2:**
   - Integrate multi-tab Agent Studio and expose the November 2026 models (`bedrock/gpt-5.6-luna`, `sarvam-105b-conversations`, `stt-rt-v6`).
