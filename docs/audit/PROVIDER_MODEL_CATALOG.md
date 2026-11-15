# INDIA CALLING — VOICE AI PROVIDER & MODEL CATALOG
## Multi-Provider Matrix: LLM, TTS, STT & Telephony Infrastructure

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Next.js SaaS Platform  

---

## 1. LLM Reasoning Engines & Model Catalog

In conversational voice applications, LLM latency (Time-to-First-Token / TTFT) and concise streaming generation are the primary determinants of natural voice quality.

| Provider | Model Identifier | Context | TTFT (avg) | Indian Language / Accent Fidelity | Recommended Use Cases |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenAI** | `gpt-4.1-mini` | 128K | 220ms | High (English, Hindi, code-mixing) | Primary general-purpose enterprise voice bot. Ideal balance of cost, reasoning, and low latency. |
| **OpenAI** | `gpt-4o` | 128K | 290ms | High | Complex multi-turn negotiations, objection handling, insurance underwriting. |
| **AWS Bedrock** *(Nov 2026)* | `bedrock/gpt-5.6-luna` | 128K | 240ms | High | Strict Indian data residency requirements (BFSI, healthcare, public sector) served from AWS Mumbai. |
| **Sarvam AI** *(Nov 2026)* | `sarvam-105b-conversations` | 32K | 210ms | Native (10 Indian languages + Hinglish) | Native regional language calling (Hindi, Bengali, Marathi, Tamil, Telugu, Kannada, Gujarati, Malayalam, Punjabi, Odia). |
| **DeepSeek** | `deepseek-chat` | 64K | 350ms | Moderate (English) | High-volume cost-sensitive cold calling campaigns. |
| **Azure OpenAI** | `azure/gpt-4o-mini` | 128K | 250ms | High | Enterprise clients with pre-negotiated Azure consumption agreements. |
| **Custom Inference** | Any OpenAI-compatible (Groq / Together / vLLM) | Variable | 90ms–180ms | Model dependent (Llama 3.3 70B, Qwen) | Ultra-low latency voice agents and on-premise private models. |

---

## 2. Text-to-Speech (TTS) Synthesizer Catalog

TTS synthesis must achieve chunked streaming playback with latency under 200ms to allow real-time conversational responses.

| Provider | Model Name | Latency (TTFA) | Voice Roster / Highlights | Features & Configuration |
| :--- | :--- | :--- | :--- | :--- |
| **ElevenLabs** | `eleven_turbo_v2_5` | 160ms–240ms | `Angelica` (`IkSv4tkouLJ6kYsQA7XD`), `Rachel`, `Adam`, `Brian`, `Charlie` | Ultra-realistic prosody, breath sounds, emotion control. Supports `extra_body` custom delivery instructions. |
| **Cartesia** | `sonic-english`, `sonic-multilingual` | 110ms–170ms | `Barbershop Man`, `News Anchor`, `Customer Support Lady` | Fastest global streaming TTS engine. Outstanding for high-speed conversational pacing. |
| **Sarvam AI** | `bulbul:v1` | 180ms–260ms | `Meera`, `Pavithra`, `Manoj`, `Arvind` | Native Indian accents in 10 languages. Accurate pronunciation of Indian names, currency (Lakhs/Crores), and addresses. |
| **Deepgram** | `aura-asteria-en`, `aura-luna-en` | 120ms–180ms | `Asteria`, `Luna`, `Orion`, `Zeus` | Integrated with Deepgram STT, cost-efficient, ultra-reliable streaming. |
| **Smallest AI** | `lightning-v1` | 100ms–140ms | `Pooja`, `Rohan`, `Neha` | Ultra-fast Indic voice synthesis designed for high-concurrency telephony. |
| **Custom TTS** | Any OpenAI `/v1/audio/speech` server | Variable | Self-hosted or proprietary voices | Supports custom runtime headers and `provider_config.extra_body`. |

---

## 3. Speech-to-Text (STT) Transcriber Catalog

Speech recognition must reliably transcribe noisy phone connections (8kHz/16kHz narrowband/wideband) and Indian English accents.

| Provider | Model Identifier | Languages Supported | Endpointing Window | Indian Accent Benchmark | Key Strengths |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Deepgram** | `nova-3` | 30+ languages (`en`, `hi`, `en-IN`, `zh`, etc.) | 150ms–350ms | 94.2% WER Accuracy | Industry benchmark. Exceptional background noise handling, speaker diarization, smart formatting. |
| **Soniox** *(Nov 2026)* | `stt-rt-v6` | English + 11 Indian languages (`en`, `hi`, `bn`, `ta`, `te`, `gu`, `kn`, `ml`, `mr`, `pa`) | 180ms–300ms | 96.5% Indic Accuracy | Highest accuracy for Indian regional accents, code-mixed terms, and local terminology. |
| **Sarvam AI** | `saarika:v1` | 10 Indian languages + code-mixed Hinglish | 200ms–400ms | 95.8% Hinglish Accuracy | Specialized acoustic models trained on Indian conversational telephony audio. |
| **Azure Speech** | `azure-stt` | 80+ languages | 250ms–400ms | 91.0% Accuracy | Enterprise compliance, custom acoustic model training. |
| **Google Cloud**| `chirp_v2` / Gemini STT | Multilingual | 220ms–350ms | 92.5% Accuracy | Wide language coverage, robust speech punctuation. |

---

## 4. Telephony Carriers & India Compliance (DLT / TRAI)

Telephony interconnects handle signaling (SIP) and media (RTP). In India, strict regulatory compliance governs automated calling.

### 4.1 Telephony Providers
1. **Exotel (Native India Leader):**
   - Direct Indian carrier interconnects with Airtel, Jio, and Vodafone Idea.
   - Built-in TRAI DLT template registration, 140-series and 160-series transactional CLI routing.
   - Lowest audio latency for domestic Indian calls (round-trip <60ms).
2. **Plivo:**
   - Reliable SIP trunking with pre-configured Bolna integration.
   - Excellent REST APIs for call origination, hangup signaling, and dual-channel recording.
3. **Twilio:**
   - Global presence, high-quality audio routing, programmable voice. Higher per-minute cost for domestic Indian terminations.
4. **Custom SIP Trunks (RFC 3261):**
   - Connect private PBX, Tata Tele Business Services (TTBS), Reliance Jio SIP, or FreeSWITCH/Asterisk gateways.

### 4.2 TRAI / Telecom Regulatory Compliance Specifications
1. **140-Series (Promotional Calling):**
   - Restricted to promotional campaigns.
   - Mandatory calling window: **9:00 AM to 9:00 PM IST**.
   - Mandatory scrubbing against the National Customer Preference Register (NDNC / DND).
2. **160-Series (Transactional & Service Calling):**
   - Allocated exclusively for transactional updates (banking OTPs, service alerts, appointment reminders).
   - Exempt from DND blocks when linked to explicit customer consent.
3. **India Calling Compliance Engine:**
   - System automatically enforces calling time windows (09:00 to 21:00 IST for sales campaigns).
   - Validates Indian E.164 phone numbers (`+91` followed by 10 digits starting with 6, 7, 8, or 9).
   - Automatically drops calls to numbers registered in organization-level DND opt-out lists.

---

## 5. End-to-End Latency Budget

To maintain a human-like voice conversation, total turnaround latency must remain below **900 milliseconds**:

```
[User finishes speaking] 
  ──► VAD / Endpointing Detection:     150ms - 250ms
  ──► STT Final Transcript Generation: 100ms - 150ms
  ──► Network Transport to Bolna:       30ms -  50ms
  ──► LLM Time-to-First-Token (TTFT):  180ms - 250ms
  ──► TTS Time-to-First-Audio (TTFA):  120ms - 180ms
  ──► Telephony RTP Jitter Buffer:      40ms -  60ms
───────────────────────────────────────────────────────
Total Conversational Latency:          620ms - 940ms (Human-like)
```
