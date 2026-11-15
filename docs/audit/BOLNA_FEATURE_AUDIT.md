# INDIA CALLING — MASTER BOLNA REVERSE ENGINEERING FEATURE AUDIT
## Comprehensive Reverse Engineering of Bolna Voice AI Agent Studio Architecture

**Document Version:** 2.0  
**Date:** November 2026  
**Author:** Principal Software Architect & Voice AI Integration Specialist  
**Reference Platform:** Bolna AI (API v2, Dashboard Engine: Cascaded & Graph)  
**Target Platform:** India Calling (Enterprise Multi-Tenant Postpaid SaaS)  

---

## 1. Executive Overview & System Architecture

Bolna Voice AI is an execution runtime for conversational voice agents. At its core, Bolna provides two execution paradigms:
1. **Cascaded Pipeline (Default & Production Standard):** A sequential pipeline where raw audio is streamed from telephony $\rightarrow$ **Transcriber (STT)** $\rightarrow$ text stream $\rightarrow$ **LLM Agent** $\rightarrow$ token stream $\rightarrow$ **Synthesizer (TTS)** $\rightarrow$ audio stream $\rightarrow$ telephony output.
2. **Speech-to-Speech (S2S):** Direct audio-in to audio-out models (e.g. OpenAI Realtime, Gemini Live).

For enterprise multi-tenant telephony in India, the **Cascaded Pipeline** is the battle-tested standard because it provides modular provider choice (e.g., Deepgram/Soniox for Indian-accent STT, OpenAI/Bedrock/Sarvam for reasoning, and ElevenLabs/Sarvam for natural Indic voice synthesis).

```
   [ Caller / PSTN ] 
          │ 
     (RTP Stream)
          ▼
   [ Telephony Layer: Plivo / Exotel / Twilio / SIP ]
          │ 
   ┌──────┴───────────────────────────────────────────────────────┐
   │                  BOLNA CASCADED PIPELINE                     │
   │                                                              │
   │  1. Transcriber (STT)      Deepgram Nova-3 / Soniox v6       │
   │     - Linear16 16kHz audio chunking & VAD                   │
   │     - Endpointing (200-500ms), Keyword boosting              │
   │                         │ (Streamed Transcript)              │
   │                         ▼                                    │
   │  2. LLM Engine             GPT-4.1-mini / Bedrock / Sarvam  │
   │     - System Prompt Canvas + Dynamic Context {{vars}}        │
   │     - Function Calling / Tools (Cal.com, Transfer, Webhooks) │
   │     - Knowledge Grounding RAG Context                        │
   │                         │ (Token Stream)                     │
   │                         ▼                                    │
   │  3. Synthesizer (TTS)      ElevenLabs Turbo 2.5 / Sarvam     │
   │     - Low-latency chunked synthesis (buffer: 100-250ms)      │
   │     - Extra body delivery params & voice modulation          │
   └──────┬───────────────────────────────────────────────────────┘
          │ (Audio Chunks)
          ▼
   [ Caller Earpiece ] ◄── Interruption / Barge-in Handler
```

India Calling acts as the complete SaaS control plane, tenant isolation boundary, billing governor, and campaign orchestrator around Bolna's execution runtime.

---

## 2. Pillar 1: Agent Core & Metadata (Tab 1 — Agent)

The Agent Core tab governs identity, conversational greeting behavior, and webhook destinations.

### 2.1 Configuration Attributes
| Parameter | Bolna JSON Key | Type | Description & Production Behavior |
| :--- | :--- | :--- | :--- |
| **Agent Name** | `agent_name` | string | Internal administrative label for the voice bot. |
| **Welcome Message** | `agent_welcome_message` | string | First utterance spoken by the agent upon call pickup. Supports dynamic parameters like `{{customer_name}}`. |
| **Welcome Prompt Mode**| `welcome_prompt_mode` | enum | `static` (speaks exact text) or `dynamic` (LLM generates greeting conditioned on context). |
| **Call Summary Toggle**| `call_summary_enabled`| boolean | When enabled (`true`), Bolna automatically runs a post-call summary prompt and populates `summary` and `extracted_data['General']['Call Summary']`. Disabled by default to save LLM tokens. |
| **Webhook URL** | `webhook_url` | string | Destination HTTPS endpoint for call lifecycle webhooks (`queued`, `in-progress`, `call-disconnected`, `completed`). |
| **Subaccount Key** | `subaccount_id` | string | Optional multi-tenant subaccount identifier starting with `sa-`. |

### 2.2 Critical Execution Mechanics: Welcome Message
- If `agent_welcome_message` is non-empty, the synthesizer pre-renders or immediately synthesizes the audio chunk so the caller hears speech within 300–600ms of answering.
- Dynamic parameters (`{{customer_name}}`, `{{project_name}}`, `{{due_date}}`) are replaced dynamically per call via `user_data` in the `POST /call` dispatch payload.

---

## 3. Pillar 2: Intelligence & LLM Reasoning (Tab 2 — Intelligence)

The Intelligence configuration defines the agent's cognition, conversational policy, system prompts, dynamic variables, and inference engine.

### 3.1 LLM Providers & Models Matrix
Bolna supports native connections, BYOK (Bring Your Own Key), and Bolna-managed keys:
1. **OpenAI:** `gpt-4.1-mini`, `gpt-4o`, `gpt-4o-mini`, `gpt-3.5-turbo`.
2. **AWS Bedrock (November 2026 Update):** `bedrock/gpt-5.6-luna`. Deployed in the AWS India region (Mumbai), ensuring 100% in-country data residency for Indian banking, insurance, and enterprise clients.
3. **Sarvam AI (November 2026 Update):** `sarvam-105b-conversations` (Sarvam 105B Chat). Optimized specifically for 10 Indian languages (Hindi, Bengali, Marathi, Tamil, Telugu, Kannada, Gujarati, Malayalam, Punjabi, Odia) + Indian English code-mixing (Hinglish). Features a 32K context window.
4. **Azure OpenAI:** Custom deployments (`gpt-4o`, `gpt-35-turbo`) with regional endpoints.
5. **DeepSeek:** `deepseek-chat` for cost-efficient high-reasoning tasks.
6. **OpenRouter & Custom Inference:** Supports any OpenAI-compatible `/v1/chat/completions` endpoint (e.g., Groq, Together AI, vLLM self-hosted).

### 3.2 Hyperparameter & Prompt Settings
| Bolna JSON Key | Type | Range / Default | Purpose |
| :--- | :--- | :--- | :--- |
| `llm_config.provider` | string | `openai`, `bedrock`, `sarvam`, `azure`, `deepseek` | Inference vendor |
| `llm_config.model` | string | Model identifier | Model family name |
| `llm_config.temperature`| float | `0.0` to `1.0` (Default: `0.2`) | Determinism control. Voice bots require low temperature (`0.1`–`0.3`) to prevent hallucinations. |
| `llm_config.max_tokens` | integer | `50` to `500` (Default: `150`) | Caps reply length. Short replies (1-2 sentences) are critical for conversational naturalness. |
| `system_prompt` | string | Text (Markdown supported) | Foundational prompt instructions, rules of engagement, and persona definition. |
| `agent_flow_type` | enum | `streaming` \| `non-streaming` | Must be `streaming` for conversational low-latency turn-taking. |

### 3.3 Dynamic Context Variables
Prompts utilize Mustache syntax `{{variable_name}}`. At call dispatch time, India Calling passes a JSON dictionary `user_data` in `POST /call`. Bolna interpolates variables before the first LLM generation:
```text
System: You are Priya, a customer specialist for {{company_name}}. 
You are speaking with {{customer_name}} regarding their inquiry about {{project_name}}.
```

---

## 4. Pillar 3: Audio & Voice Synthesis (Tab 3 — Audio / Voices)

The Audio configuration converts generated text tokens into natural human-sounding speech with ultra-low latency.

### 4.1 Supported Synthesizer Providers
1. **ElevenLabs:** 
   - Model: `eleven_turbo_v2_5` (Ultra-low latency streaming model).
   - Pre-built high quality voices: `Angelica` (`IkSv4tkouLJ6kYsQA7XD`), `Rachel`, `Adam`, `Charlie`.
   - Custom voice cloning via ElevenLabs Voice Lab.
   - **November 2026 Update — `extra_body`:** Allows custom runtime parameters to be sent to custom TTS servers:
     ```json
     "extra_body": {
       "speed": 1.1,
       "language": "en-IN",
       "instructions": "Speak calmly, professionally and warmly with Indian intonation."
     }
     ```
2. **Cartesia:**
   - Model: `sonic-english`, `sonic-multilingual`.
   - Latency: Sub-150ms time-to-first-audio chunk.
3. **Sarvam AI (`bulbul:v1`):**
   - Native Indian accents with proper phoneme rendering for regional terminology.
4. **Deepgram Aura:** `aura-asteria-en`, `aura-luna-en`, `aura-zeus-en`.
5. **Smallest AI & Rime:** High-speed Indic and US English synthesis.

### 4.2 Synthesizer Configuration Schema
```json
"synthesizer": {
  "provider": "elevenlabs",
  "provider_config": {
    "voice": "Angelica",
    "voice_id": "IkSv4tkouLJ6kYsQA7XD",
    "model": "eleven_turbo_v2_5",
    "extra_body": {
      "speed": 1.05
    }
  },
  "stream": true,
  "buffer_size": 150,
  "audio_format": "wav"
}
```
- `buffer_size` (ms): Defines how many tokens are accumulated before synthesizing the first audio frame. Typical sweet spot: 100ms–250ms.

---

## 5. Pillar 4: Languages & Speech-to-Text (Tab 4 — Languages)

Governs caller audio transcription, speech recognition models, endpointing, and keyword biasing.

### 5.1 Supported STT Providers & Models
1. **Deepgram (Standard Global Default):**
   - Model: `nova-3` (Streaming, multi-lingual, high accuracy in background noise).
2. **Soniox (November 2026 Update):**
   - Model: `stt-rt-v6` (Soniox v6 Realtime).
   - State-of-the-art for Indian accent English and 11 Indian regional languages: English, English (India), Hindi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Marathi, Punjabi.
3. **Sarvam AI (`saarika:v1`):** Specialized for Indic code-mixed speech (e.g. Hinglish).
4. **Google Cloud Speech & Azure Speech Services.**
5. **Chinese (Mandarin) `zh` (November 2026 Update):** Supported via Deepgram `nova-3`, Soniox v6, and Azure.

### 5.2 Speech Recognition Parameters
- `language`: ISO language code (`en`, `hi`, `en-IN`, `bn`, `ta`, `te`, `zh`).
- `endpointing` (ms): The silence duration that Bolna waits after the user stops speaking before deciding the user turn is complete and dispatching to the LLM. 
  - Standard range: 150ms–400ms.
  - Fast conversational: 200ms.
  - Slower callers (elderly/formal): 400ms–500ms.
- `keywords` (ASR context boosting): Comma-separated domain vocabulary, brand names, product SKUs, or medical terms to prevent transcription errors:
  - Example: `["India Calling", "Prestige Estates", "Whitefield", "Villa", "BHK", "Crore"]`

---

## 6. Pillar 5: Calling, Telephony & Guardrails (Tab 5 — Calling)

Governs telephony trunking, India DLT/TRAI compliance, hangup behaviors, and duration limits.

### 6.1 Supported Telephony Gateways
1. **Plivo:** Global and Indian outbound SIP trunking.
2. **Exotel:** Native Indian telecom cloud provider, offering pre-approved 140-series and 160-series DLT transactional numbers.
3. **Twilio:** Global SIP & PSTN trunking.
4. **Vobiz & Tata Tele / Jio SIP Trunks:** Custom RFC 3261 SIP interconnects with IP-authenticated gateway routing.

### 6.2 Telephony Guardrail Parameters
| Key | Type | Description |
| :--- | :--- | :--- |
| `call_terminate` | integer (seconds) | Hard ceiling on call duration (e.g. 600s = 10 mins). Prevents infinite call loops and unexpected billing runaways. |
| `hangup_after_silence` | integer (seconds) | Disconnects call if caller stays completely silent for X seconds (default: 10s–15s). |
| `auto_retry` | object | Retries failed, busy, or unanswered calls up to $N$ times with exponential backoff. |
| `answered_by_voice_mail` | boolean | Voicemail detection flag. Bolna's AMD (Answering Machine Detection) flags robotic voicemail greetings. |

---

## 7. Pillar 6: Conversational Engine & Turn-Taking (Tab 6 — Engine)

Controls the psychological and acoustic dynamics of conversation: interruptions, barge-in sensitivity, and latency optimization.

### 7.1 Interruption Handling (Barge-In)
- When enabled, if the user starts speaking while the synthesizer audio is playing back on the line:
  1. The transcriber detects user audio energy.
  2. Telephony immediately halts audio playback on the caller's earpiece (within <100ms).
  3. The LLM generation stream is cancelled.
  4. The partial transcript is ingested, and a new turn is evaluated.
- Interruption threshold (dB/ms): Configurable sensitivity to ignore background coughs or transient line noise while promptly reacting to deliberate speech.

### 7.2 Toolchain Sequential vs Graph Execution
- Bolna supports sequential pipelining:
  ```json
  "toolchain": {
    "execution": "sequential",
    "pipelines": [["transcriber", "llm", "synthesizer"]]
  }
  ```
- Or multi-node Graph Agents where individual dialogue states have separate prompts, models, and tools.

---

## 8. Pillar 7: Tools & Integrations (Tab 7 — Tools)

Allows the voice bot to perform external real-world actions during the call.

### 8.1 Built-in Tool Ecosystem
1. **Cal.com Integration:**
   - Lets the agent check calendar availability and book appointments live on the phone.
   - Bolna provides native tool definitions: `check_availability`, `book_appointment`.
2. **WhatsApp Notification (AiSensy / Gupshup):**
   - Triggers WhatsApp template messages to the caller during or immediately after the call (e.g., sending a brochure or confirmation link).
3. **Live Call Transfer (SIP / PSTN Refer):**
   - Transmits a SIP `REFER` or bridge request to hand the call over to a human operator or specialist queue.
4. **Custom REST Webhook Tools:**
   - Declares OpenAPI-compatible function schemas. When the LLM calls a function (e.g., `check_order_status(order_id)`), Bolna dispatches an HTTP POST to India Calling's webhook, awaits the JSON response, and injects the output back into the conversation turn.

---

## 9. Pillar 8: Extractions & Post-Call Analytics (Tab 8 — Extractions)

Extracts structured domain data from the completed conversation.

### 9.1 Structured Extraction Schema
Under `agent_config.tasks[0].task_config.extraction_details`, developers define JSON schemas for automated extraction:
```json
{
  "extraction_details": {
    "qualification": {
      "type": "string",
      "enum": ["HOT", "WARM", "COLD", "NOT_INTERESTED"],
      "description": "Lead buying temperature"
    },
    "budget_inr": {
      "type": "number",
      "description": "Customer budget in Lakhs or Crores"
    },
    "site_visit_scheduled": {
      "type": "boolean",
      "description": "Whether customer agreed to a visit"
    },
    "preferred_date": {
      "type": "string",
      "description": "Date requested by caller"
    }
  }
}
```

### 9.2 Post-Call Webhook Processing
Bolna dispatches execution payloads to `webhook_url`. The status transitions are:
1. `queued`: Call dispatched to carrier queue.
2. `in-progress`: Call answered by recipient.
3. `call-disconnected`: Line dropped. Note: `conversation_duration` is `0` here!
4. `completed`: Final payload containing:
   - Verified `conversation_duration` in seconds.
   - Telephony `recording_url` (MP3/WAV).
   - Complete word-level `transcript`.
   - `extracted_data` conforming to schema.
   - Itemized `cost_breakdown` (platform, network, transcriber, llm, synthesizer).
   - Telephony carrier latency data (`time_to_first_audio`).

---

## 10. Pillar 9: Agent Versioning API (November 2026 Release)

The November 2026 Bolna release introduced native versioning to decouple development edits from live production campaigns.

### 10.1 Versioning Endpoints & Lifecycle
- `POST /v2/agent/{agent_id}/versions`: Saves configuration as an immutable new version snapshot without affecting live calls.
- `PUT /v2/agent/{agent_id}/versions/{agent_version_id}`: Edits a draft version.
- `GET /v2/agent/{agent_id}/versions`: Lists version history with `is_current: true` flag.
- `POST /v2/agent/{agent_id}/versions/{agent_version_id}/set_current`: Promotes or rolls back an agent version in production.
- `POST /call`: Takes optional `agent_version_id`. Allows running A/B testing or staging test calls on a draft version before publishing to high-volume campaigns.

---

## 11. Security & Whitelisting Specifications

All inbound webhooks from Bolna originate exclusively from designated egress IP addresses:
- `13.203.39.153`
- `13.126.9.249`
- `13.202.133.53`

India Calling must enforce firewall and middleware IP verification or cryptographic HMAC token validation on `/api/webhooks/bolna` to prevent spoofed call completion reports.
