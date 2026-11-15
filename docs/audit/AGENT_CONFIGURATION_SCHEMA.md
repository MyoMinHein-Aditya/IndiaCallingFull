# INDIA CALLING — CANONICAL AGENT CONFIGURATION SCHEMA
## Comprehensive JSON Schema, Validation Rules & Database-to-Bolna Bidirectional Mapping

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Next.js Studio & API Sync Layer  

---

## 1. Architectural Overview

India Calling maintains an industry-agnostic, tenant-isolated canonical data model for AI voice agents.
When an organization configures an agent via India Calling's UI:
1. The configuration is validated against the canonical TypeScript/JSON schema.
2. The record is persisted in PostgreSQL (`agents` and `agent_versions` tables).
3. The sync adapter translates the canonical model into Bolna's v2 JSON payload.
4. The agent is provisioned or updated on Bolna via `POST /v2/agent` or `PUT /v2/agent/{id}`.

---

## 2. Canonical JSON Schema Specification

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "IndiaCallingAgentConfiguration",
  "type": "object",
  "required": [
    "name",
    "prompt",
    "llmProvider",
    "llmModel",
    "voiceProvider",
    "voiceId",
    "language",
    "telephonyProvider"
  ],
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "organizationId": {
      "type": "string"
    },
    "bolnaAgentId": {
      "type": "string"
    },
    "name": {
      "type": "string",
      "minLength": 3,
      "maxLength": 100
    },
    "description": {
      "type": "string",
      "maxLength": 500
    },
    "objective": {
      "type": "string"
    },
    "agentType": {
      "type": "string",
      "enum": ["sales", "support", "survey", "reminder", "recruitment", "custom"]
    },
    "agentMode": {
      "type": "string",
      "enum": ["INBOUND", "OUTBOUND"],
      "default": "OUTBOUND"
    },
    "welcomeMessage": {
      "type": "string",
      "maxLength": 500
    },
    "prompt": {
      "type": "string",
      "minLength": 20
    },
    "llmProvider": {
      "type": "string",
      "enum": ["openai", "bedrock", "sarvam", "azure", "deepseek", "custom"],
      "default": "openai"
    },
    "llmModel": {
      "type": "string",
      "default": "gpt-4.1-mini"
    },
    "temperature": {
      "type": "number",
      "minimum": 0.0,
      "maximum": 1.0,
      "default": 0.2
    },
    "maxTokens": {
      "type": "integer",
      "minimum": 50,
      "maximum": 800,
      "default": 150
    },
    "voiceProvider": {
      "type": "string",
      "enum": ["elevenlabs", "cartesia", "sarvam", "deepgram", "smallest", "rime"],
      "default": "elevenlabs"
    },
    "voiceId": {
      "type": "string",
      "default": "IkSv4tkouLJ6kYsQA7XD"
    },
    "voiceName": {
      "type": "string",
      "default": "Angelica"
    },
    "voiceSpeed": {
      "type": "number",
      "minimum": 0.5,
      "maximum": 2.0,
      "default": 1.0
    },
    "language": {
      "type": "string",
      "enum": ["en", "en-IN", "hi", "bn", "ta", "te", "gu", "kn", "ml", "mr", "pa", "zh"],
      "default": "en-IN"
    },
    "transcriptionProvider": {
      "type": "string",
      "enum": ["deepgram", "soniox", "sarvam", "azure", "google"],
      "default": "deepgram"
    },
    "transcriptionModel": {
      "type": "string",
      "default": "nova-3"
    },
    "endpointingMs": {
      "type": "integer",
      "minimum": 100,
      "maximum": 1000,
      "default": 250
    },
    "asrKeywords": {
      "type": "array",
      "items": { "type": "string" },
      "default": []
    },
    "telephonyProvider": {
      "type": "string",
      "enum": ["plivo", "exotel", "twilio", "vobiz", "sip"],
      "default": "plivo"
    },
    "fromPhoneNumber": {
      "type": "string",
      "pattern": "^\\+[1-9]\\d{1,14}$"
    },
    "callTerminateSeconds": {
      "type": "integer",
      "minimum": 30,
      "maximum": 3600,
      "default": 600
    },
    "hangupAfterSilenceSeconds": {
      "type": "integer",
      "minimum": 5,
      "maximum": 60,
      "default": 10
    },
    "interruptionSensitivity": {
      "type": "number",
      "minimum": 0.0,
      "maximum": 1.0,
      "default": 0.5
    },
    "callSummaryEnabled": {
      "type": "boolean",
      "default": true
    },
    "toolsConfig": {
      "type": "object",
      "properties": {
        "calComEnabled": { "type": "boolean", "default": false },
        "calComApiKey": { "type": "string" },
        "calComEventTypeId": { "type": "string" },
        "whatsappFollowup": { "type": "boolean", "default": false },
        "transferNumber": { "type": "string" },
        "customWebhooks": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["name", "url", "method"],
            "properties": {
              "name": { "type": "string" },
              "url": { "type": "string", "format": "uri" },
              "method": { "type": "string", "enum": ["GET", "POST"] },
              "description": { "type": "string" }
            }
          }
        }
      }
    },
    "extractionSchema": {
      "type": "object",
      "description": "Key-value pair schema for post-call data extraction"
    }
  }
}
```

---

## 3. Bidirectional Schema Mapping Table

| India Calling Canonical Field | PostgreSQL Column | Bolna v2 API Key Path | Default Value | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `name` | `agents.name` | `agent_config.agent_name` | `"Voice Bot"` | Label on UI and logs |
| `welcomeMessage` | `agents.welcome_message` | `agent_config.agent_welcome_message` | `""` | Spoken greeting |
| `prompt` | `agents.prompt` | `agent_prompts.task_1.system_prompt` | `""` | System persona |
| `llmProvider` | `agents.llm_provider` | `tools_config.llm_agent.llm_config.provider`| `"openai"` | OpenAI, Bedrock, etc. |
| `llmModel` | `agents.llm_model` | `tools_config.llm_agent.llm_config.model` | `"gpt-4.1-mini"` | Specific model name |
| `temperature` | `agents.temperature` | `tools_config.llm_agent.llm_config.temperature` | `0.2` | Creativity control |
| `maxTokens` | `agents.max_tokens` | `tools_config.llm_agent.llm_config.max_tokens` | `150` | Length ceiling |
| `voiceProvider` | `agents.voice_provider` | `tools_config.synthesizer.provider` | `"elevenlabs"` | TTS vendor |
| `voiceId` | `agents.voice_id` | `tools_config.synthesizer.provider_config.voice_id` | `IkSv4tkouLJ6kYsQA7XD` | Voice identifier |
| `voiceSpeed` | `agents.voice_speed` | `tools_config.synthesizer.provider_config.extra_body.speed` | `1.0` | Nov 2026 feature |
| `language` | `agents.language` | `tools_config.transcriber.language` | `"en-IN"` | ISO code |
| `transcriptionProvider` | `agents.transcription_provider` | `tools_config.transcriber.provider` | `"deepgram"` | STT vendor |
| `transcriptionModel` | `agents.transcription_model` | `tools_config.transcriber.model` | `"nova-3"` | STT model name |
| `endpointingMs` | `agents.endpointing_ms` | `tools_config.transcriber.endpointing` | `250` | Silence timeout |
| `asrKeywords` | `agents.asr_keywords` | `tools_config.transcriber.keywords` | `[]` | Domain vocabulary |
| `callTerminateSeconds` | `agents.call_terminate_seconds`| `task_config.call_terminate` | `600` | Safety cutoff |
| `hangupAfterSilence` | `agents.hangup_after_silence` | `task_config.hangup_after_silence` | `10` | Dead-line cutoff |
| `callSummaryEnabled` | `agents.call_summary_enabled`| `agent_config.call_summary_enabled` | `true` | Post-call summary |
| `extractionSchema` | `agents.extraction_schema` | `task_config.extraction_details` | `{}` | Structured JSON output |
