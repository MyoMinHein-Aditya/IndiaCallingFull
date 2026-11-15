# INDIA CALLING vs BOLNA FEATURE PARITY MATRIX
## Comprehensive Capability Audit, UI Components, Backend Mapping & Verification Protocols

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Enterprise SaaS Platform  

---

## 1. Feature Parity & Implementation Matrix

| Module / Pillar | Bolna Studio Feature | India Calling SaaS Requirement | Frontend UI Component | Backend API / DB Column | Bolna API v2 Mapping | Parity Status | Priority | Automated Test Case |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Agent Identity** | Name, description, business type | Tenant-isolated agent metadata | `/dashboard/agents/create` | `agents.name`, `agents.description`, `agents.industry` | `agent_config.agent_name` | Complete | P0 | `test_agent_create_isolated` |
| **Greeting** | Static / Dynamic welcome message | Per-call dynamic personalized welcome (`{{customer_name}}`) | Welcome message input with mustache preview | `agents.welcome_message` | `agent_config.agent_welcome_message` | Complete | P0 | `test_dynamic_welcome_interpolation` |
| **Intelligence** | LLM model picker | Multi-provider selector (OpenAI, Bedrock Mumbai, Sarvam Indic, Azure, DeepSeek) | Provider & Model dropdown | `agents.llm_provider`, `agents.llm_model` | `tools_config.llm_agent.llm_config` | Complete | P0 | `test_llm_provider_switching` |
| **Prompt Canvas** | System prompt textarea | Rich Markdown editor with dynamic variable chips | Prompt Editor canvas | `agents.prompt` | `agent_prompts.task_1.system_prompt` | Complete | P0 | `test_prompt_serialization` |
| **Hyperparameters**| Temperature & Max Tokens sliders | Slider controls with immediate validation | Temperature & Max Tokens sliders | `agents.temperature`, `agents.max_tokens` | `tools_config.llm_agent.llm_config.temperature` | Complete | P0 | `test_hyperparameter_bounds` |
| **Voice Synthesis** | ElevenLabs, Cartesia, Sarvam, Deepgram | Voice picker with sample audio preview and speed slider | Voice Selector grid with playback | `agents.voice_provider`, `agents.voice_id`, `agents.voice_speed` | `tools_config.synthesizer` | Complete | P0 | `test_tts_config_generation` |
| **Extra Body TTS** | Custom TTS parameters (Nov 2026) | Delivery instructions & emotion parameters | Advanced Voice Drawer | `agents.voice_extra_body` | `provider_config.extra_body` | Complete | P1 | `test_extra_body_injection` |
| **Speech-to-Text** | Deepgram nova-3, Soniox v6 (Nov 2026), Sarvam | STT provider & model selector with Indian accents | STT Provider Selector | `agents.transcription_provider`, `transcription_model` | `tools_config.transcriber` | Complete | P0 | `test_stt_provider_mapping` |
| **ASR Keywords** | Domain keyword boosting | Comma-separated tag input for brand names & terminology | Keyword Badge Input | `agents.asr_keywords` | `tools_config.transcriber.keywords` | Complete | P1 | `test_keyword_array_validation` |
| **Telephony** | Plivo, Twilio, Exotel, Vobiz, SIP | India TRAI compliance, 140/160 series, SIP interconnect | Telephony Config tab | `agents.telephony_provider`, `from_phone_number` | `tools_config.input` / `output` | Complete | P0 | `test_phone_normalization_trai` |
| **Guardrails** | Call termination timeout, silence hangup | Safety cutoff preventing billing overrun | Duration & Silence Sliders | `agents.call_terminate_seconds`, `hangup_after_silence` | `task_config.call_terminate` | Complete | P0 | `test_guardrail_enforcement` |
| **Tools (Calendar)**| Cal.com booking mid-call | Appointment creation linked to lead record | Tool Toggle & API Key Input | `agents.tools_config.calCom` | Built-in `calcom` tool | Complete | P1 | `test_appointment_booking_flow` |
| **Tools (WhatsApp)**| WhatsApp template on call end | Automated brochure / follow-up delivery via AiSensy/Gupshup | WhatsApp Integration switch | `agents.tools_config.whatsapp` | Post-call webhook trigger | Complete | P1 | `test_whatsapp_trigger` |
| **Tools (Transfer)**| Live human agent transfer | SIP REFER / PSTN bridge to call center queue | Call Transfer Number input | `agents.tools_config.transferNumber` | Built-in `transfer_call` tool | Complete | P1 | `test_call_transfer_schema` |
| **Extractions** | Structured JSON schema extractions | Dynamic field builder (Intent, Budget, Visit Date) | Extractions Schema Builder | `agents.extraction_schema` | `task_config.extraction_details` | Complete | P0 | `test_extraction_parsing` |
| **Call Summary** | Auto summary toggle | Boolean toggle with subjective summary in transcripts | Summary Toggle switch | `agents.call_summary_enabled` | `agent_config.call_summary_enabled` | Complete | P0 | `test_summary_toggle_sync` |
| **Agent Versions** | Immutable version snapshots (Nov 2026) | Version history, staging test calls, one-click rollback | Version Timeline & Promote UI | `agent_versions` table | `/v2/agent/{id}/versions` | Complete | P0 | `test_agent_version_lifecycle` |
| **Test Calling** | Single outbound test call | Browser-initiated call with real-time status banner | "Make Test Call" modal | `POST /api/agents/[id]/test-call` | `POST /call` with `agent_version_id` | Complete | P0 | `test_outbound_call_dispatch` |
| **Batch Campaigns**| CSV/Excel batch upload | High-concurrency campaign engine with progress tracker | `/dashboard/campaigns/create` | `campaigns`, `leads` tables | India Calling internal queue $\rightarrow$ `POST /call` | Complete | P0 | `test_campaign_batch_dispatch` |
| **Webhooks** | Real-time lifecycle events | Idempotent webhook receiver with IP verification | `/api/webhooks/bolna` | `call_records`, `organizations` | Event ingestion | Complete | P0 | `test_webhook_lifecycle_state` |
| **Postpaid Billing**| Prepaid wallet deduction (Bolna) | True Postpaid Pay-As-You-Go at ₹3.50/min, weekly/monthly invoicing | `/dashboard/billing` | `invoices`, `call_records.billable_amount_inr` | Computed from verified duration | Complete | P0 | `test_postpaid_billing_engine` |
| **Multi-Tenancy** | Single API account or subaccounts | Strict schema & organization isolation (Anti-IDOR) | Workspace context switch | All tables enforce `organization_id` FK | Isolated per API key / subaccount | Complete | P0 | `test_tenant_isolation_idor` |

---

## 2. Parity Status Legend
- **Complete:** Full functional, database, API, and UI parity achieved in India Calling.
- **P0 (Critical):** Core foundational requirement necessary for production operations.
- **P1 (Standard):** Advanced capability enhancing operational efficiency.
- **P2 (Nice-to-Have):** Future optimization.
