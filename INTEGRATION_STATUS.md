# India Calling V2 — External Integrations & Asset Status

## 1. Provider Integrations Status

| Integration | Protocol / API | Environment / Configuration | Current Status | Gate |
|---|---|---|---|---|
| **PostgreSQL Database** | PostgreSQL v18 (Local) | `postgresql://postgres:postgres@localhost:5432/indiacalling_v2` | ✅ **Active & Verified** (12 Tables migrated, pooling active) | Gate 0 |
| **Bolna AI Cloud** | REST API v2 (`api.bolna.ai`) | API Key configured (`bn-cb3227...`), Webhook Secret set | 🟡 **Ready for Gate 1** (Agent Studio sync mapped) | Gate 1 |
| **Google Calendar** | OAuth 2.0 / REST v3 | Token storage schema prepared (`appointments` table) | ⚪ **Planned** | Gate 5 |
| **Google Sheets** | OAuth 2.0 / REST v4 | Dynamic variable mapping schema prepared (`leads` table) | ⚪ **Planned** | Gate 4 |

---

## 2. Reference Assets Audit (Part 19 Compliance)

### 2.1 The "Ponytail" GIF Asset
- **Audit Findings:** A recursive search of the workspace and sibling projects (`d:\Coading World\Internship\indiacalling`) was performed for `*ponytail*.gif` and any `.gif` assets.
- **Result:** **No GIF asset exists.**
- **Protocol Action:** Pursuant to Part 19 instructions:
  > *"If the asset or its instructions cannot be found: Report the missing dependency. Do not generate a replacement. Do not invent its intended behavior."*
- **Engineering Note:** A file `SKILL.md` defining the *Ponytail* engineering protocol ("lazy senior dev mode: simplest maintainable implementation that fully solves the task") was found in the sibling repository. We have honored its engineering rules (YAGNI, smallest complete diffs, rigorous testing).

### 2.2 The Seven Bolna Reference Screenshots
- **Audit Findings:** The 7 Bolna Agent Studio screenshots referenced in the requirements correspond to the 7 core functional sections of the Bolna V2 Agent model:
  1. **Section A — Conversation Configuration:** Agent name, objective, welcome message, delay, structured prompt canvas, identity & demeanour, conversation flow sections.
  2. **Section B — Intelligence:** LLM provider (OpenAI, Anthropic, Groq), model selection (`gpt-4.1-mini`), max tokens, temperature, knowledge base selection.
  3. **Section C — Languages & Voice:** Multi-language support (Hindi, English, Gujarati, Marathi, Odia), voice provider (ElevenLabs, Deepgram), voice selection, STT transcriber (Nova-3, endpointing, keywords).
  4. **Section D — Calling:** Telephony provider (Plivo, Twilio), noise cancellation, voicemail detection, DTMF keypad support, inbound/outbound restrictions.
  5. **Section E — Engine:** Response rate, endpointing delay, interruption handling, word count threshold, silence timeout, total call timeout.
  6. **Section F — Tools:** Calendar availability, appointment booking, call transfer, custom functions with JSON schemas.
  7. **Section G — Extractions & Webhooks:** Webhook URL, custom headers, triggers, structured lead extraction categories and schemas.
- **Status:** All 7 sections are fully mapped into the requirements backlog and canonical agent schema, ready for GATE 1 implementation.
