# INDIA CALLING — BOLNA v2 API COMPATIBILITY SPECIFICATION
## Reverse Engineered Technical Specification: Endpoints, Schemas, Payloads & Webhook Protocols

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Next.js Integration Layer  
**Base URL:** `https://api.bolna.ai`  

---

## 1. Authentication & Security Headers

All requests to Bolna require HTTP Bearer authentication:
```http
Authorization: Bearer bn-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Content-Type: application/json
```
- Standard organizational keys start with `bn-`.
- Subaccount keys start with `sa-`.
- India Calling securely stores tenant-encrypted or platform-level Bolna keys in environment variables or PostgreSQL and injects the header on server-side Next.js route handlers. Never expose the Bolna API key to client browsers.

---

## 2. API Endpoint Catalog

### 2.1 Account & Wallet Verification
`GET /user/me`
- **Purpose:** Verifies key validity, checks Bolna upstream credit balance, and queries active telephony concurrency limits.
- **Response (200 OK):**
```json
{
  "id": "usr_99a8b7c6d5e4",
  "name": "India Calling Platform Admin",
  "email": "telecom@indiacalling.ai",
  "wallet": 142.50,
  "concurrency": {
    "max": 50,
    "current": 4
  }
}
```

---

### 2.2 Agent Management (v2 API)

#### 2.2.1 Create Agent
`POST /v2/agent`
- **Request Headers:** `Authorization: Bearer <key>`, `Content-Type: application/json`
- **Canonical Request Body:**
```json
{
  "agent_config": {
    "agent_name": "Prestige City Sales Assistant",
    "agent_welcome_message": "Hello! Am I speaking with {{customer_name}}? I'm calling from Prestige Estates regarding your luxury villa inquiry.",
    "webhook_url": "https://indiacalling.ai/api/webhooks/bolna",
    "tasks": [
      {
        "task_type": "conversation",
        "toolchain": {
          "execution": "sequential",
          "pipelines": [["transcriber", "llm", "synthesizer"]]
        },
        "tools_config": {
          "llm_agent": {
            "agent_type": "simple_llm_agent",
            "agent_flow_type": "streaming",
            "llm_config": {
              "provider": "openai",
              "model": "gpt-4.1-mini",
              "max_tokens": 150,
              "temperature": 0.2
            }
          },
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
          },
          "transcriber": {
            "provider": "deepgram",
            "model": "nova-3",
            "language": "en",
            "stream": true,
            "encoding": "linear16",
            "sampling_rate": 16000,
            "endpointing": 250,
            "keywords": ["Prestige", "Villa", "Whitefield", "Crore", "BHK"]
          },
          "input": {
            "provider": "plivo",
            "format": "wav"
          },
          "output": {
            "provider": "plivo",
            "format": "wav"
          }
        },
        "task_config": {
          "call_terminate": 600,
          "hangup_after_silence": 10,
          "extraction_details": {
            "qualification": {
              "type": "string",
              "enum": ["HOT", "WARM", "COLD", "NOT_INTERESTED"]
            },
            "budget_inr": {
              "type": "number"
            },
            "site_visit_agreed": {
              "type": "boolean"
            }
          }
        }
      }
    ]
  },
  "agent_prompts": {
    "task_1": {
      "system_prompt": "You are a courteous, professional sales assistant for Prestige Estates. Keep every answer under 2 sentences. Your objective is to qualify the customer's budget and schedule a private site visit. If the customer is not interested, thank them politely and end the call."
    }
  }
}
```
- **Response (201 Created):**
```json
{
  "agent_id": "5bc97541-e320-4d95-a3a5-242cfe45621d",
  "state": "created"
}
```

#### 2.2.2 Get Agent
`GET /v2/agent/{agent_id}`
- **Response (200 OK):** Returns the full JSON configuration object stored on Bolna.

#### 2.2.3 Update Agent
`PUT /v2/agent/{agent_id}`
- **Request Body:** Same shape as `POST /v2/agent`.
- **Response (200 OK):**
```json
{
  "agent_id": "5bc97541-e320-4d95-a3a5-242cfe45621d",
  "state": "updated"
}
```

#### 2.2.4 Delete Agent
`DELETE /v2/agent/{agent_id}`
- **Response (200 OK):** `{ "message": "Agent deleted successfully" }`

---

### 2.3 Agent Versioning Endpoints (November 2026 Release)

Bolna v2 supports immutable versioning to protect live calling operations from unverified draft edits.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/v2/agent/{agent_id}/versions` | Creates an immutable version snapshot of the agent. |
| `GET` | `/v2/agent/{agent_id}/versions` | Lists all created versions, tagging the production version with `is_current: true`. |
| `PUT` | `/v2/agent/{agent_id}/versions/{version_id}` | Updates a draft (non-current) version. |
| `PATCH` | `/v2/agent/{agent_id}/versions/{version_id}` | Renames a version label (e.g. `v1.2-diwali-campaign`). |
| `DELETE` | `/v2/agent/{agent_id}/versions/{version_id}` | Deletes an inactive version. |
| `POST` | `/v2/agent/{agent_id}/versions/{version_id}/set_current` | Promotes the version to live production. |

---

### 2.4 Call Dispatch Operations

#### 2.4.1 Initiate Single Outbound Call
`POST /call`
- **Request Body:**
```json
{
  "agent_id": "5bc97541-e320-4d95-a3a5-242cfe45621d",
  "recipient_phone_number": "+919876543210",
  "from_phone_number": "+918035739222",
  "agent_version_id": "ver_9a8b7c6d5e4f",
  "user_data": {
    "customer_name": "Aarav Sharma",
    "project_name": "Prestige Lakeview",
    "budget": "₹3.5 Crore",
    "lead_id": "lead_01HXYZ99"
  }
}
```
- **Response (200 OK):**
```json
{
  "message": "done",
  "status": "queued",
  "execution_id": "b7140255-af33-4608-8e97-04dd944b8e48"
}
```

#### 2.4.2 Fetch Execution Details
`GET /executions/{execution_id}`
- **Response (200 OK):**
```json
{
  "id": "b7140255-af33-4608-8e97-04dd944b8e48",
  "agent_id": "5bc97541-e320-4d95-a3a5-242cfe45621d",
  "status": "completed",
  "termination_reason": "client_hangup",
  "conversation_duration": 84,
  "total_cost": 4.12,
  "user_number": "+919876543210",
  "agent_number": "+918035739222",
  "transcript": "assistant: Hello! Am I speaking with Aarav Sharma?...\nuser: Yes, speaking. Tell me about the project...",
  "telephony_data": {
    "duration": 84,
    "recording_url": "https://api.bolna.ai/recordings/call/b7140255-af33-4608-8e97-04dd944b8e48.mp3",
    "call_type": "outbound",
    "provider": "plivo",
    "hangup_by": "user",
    "hangup_reason": "normal_clearing",
    "to_number_carrier": "Bharti Airtel Ltd"
  },
  "cost_breakdown": {
    "platform": 2.00,
    "network": 1.40,
    "transcriber": 0.35,
    "llm": 0.22,
    "synthesizer": 0.15
  },
  "extracted_data": {
    "General": {
      "Call Summary": {
        "subjective": "Customer confirmed interest in 4 BHK villa. Requested site visit for Saturday morning."
      }
    },
    "qualification": "HOT",
    "budget_inr": 35000000,
    "site_visit_agreed": true
  },
  "latency_data": {
    "time_to_first_audio": 195.4
  }
}
```

---

## 3. Webhook Lifecycle Protocol

Bolna delivers real-time HTTP POST notifications to `webhook_url`.

### 3.1 Network & Firewall Security
- **Origin IPs:** Whitelist `13.203.39.153`, `13.126.9.249`, `13.202.133.53`.

### 3.2 State Machine
```
[Call Dispatched]
       │
       ▼
 1. "queued" ──────► (Bolna queuing telephony signaling)
       │
       ▼
 2. "in-progress" ──► (Recipient answered; RTP stream live)
       │
       ▼
 3. "call-disconnected" (Line dropped; duration: 0, partial state)
       │
       ▼
 4. "completed" ────► (FINAL STATE: Audio compiled, duration verified,
                      transcript ready, extractions computed, cost calculated)
```

> **CRITICAL RULE:** Never trigger customer billing or final lead qualification on `call-disconnected`. India Calling's webhook handler only settles billing and completes records when `status == 'completed'` or upon terminal failure states (`no-answer`, `busy`, `failed`).
