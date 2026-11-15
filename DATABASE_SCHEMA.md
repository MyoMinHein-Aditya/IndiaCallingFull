# India Calling V2 — Multi-Tenant Database Schema Specification

## Database Engine: PostgreSQL

The application connects to `indiacalling_v2` on PostgreSQL. All tables are created in the `public` schema and enforce multi-tenant isolation via mandatory `organization_id` references and indexes.

---

## 1. Table Definitions

### 1.1 `users`
Global user registry.
- `id` (UUID, PK, DEFAULT `gen_random_uuid()`)
- `email` (VARCHAR(255), UNIQUE, NOT NULL)
- `password_hash` (VARCHAR(255), NOT NULL)
- `full_name` (VARCHAR(255), NOT NULL)
- `phone` (VARCHAR(50))
- `is_active` (BOOLEAN, DEFAULT TRUE)
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.2 `organizations`
Tenant definitions.
- `id` (VARCHAR(100), PK)
- `name` (VARCHAR(255), NOT NULL)
- `legal_name` (VARCHAR(255))
- `slug` (VARCHAR(100), UNIQUE, NOT NULL)
- `industry` (VARCHAR(100), NOT NULL) — **Immutable Business Category**
- `business_category` (VARCHAR(100))
- `display_name` (VARCHAR(255))
- `description` (TEXT)
- `contact_email` (VARCHAR(255))
- `contact_phone` (VARCHAR(50))
- `website` (VARCHAR(255))
- `address` (TEXT)
- `telephony_rate_per_min` (NUMERIC(10, 2), DEFAULT 3.50)
- `balance_inr` (NUMERIC(12, 4), DEFAULT 0.0000)
- `reserved_balance_inr` (NUMERIC(12, 4), DEFAULT 0.0000)
- `is_active` (BOOLEAN, DEFAULT TRUE)
- `business_profile` (JSONB, DEFAULT '{}')
- `phone_config` (JSONB, DEFAULT '{}')
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.3 `organization_members`
User membership and RBAC role assignment per organization.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `user_id` (UUID, FK -> `users.id` ON DELETE CASCADE)
- `role` (VARCHAR(50), CHECK IN ('ORGANIZATION_OWNER', 'ORGANIZATION_ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'))
- `permissions` (JSONB, DEFAULT '[]')
- `is_active` (BOOLEAN, DEFAULT TRUE)
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())
- Unique constraint: `(organization_id, user_id)`

### 1.4 `audit_logs`
Immutable audit trail for compliance, security, and administrative tracking.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `user_id` (UUID, FK -> `users.id` ON DELETE SET NULL)
- `action` (VARCHAR(100), NOT NULL)
- `resource_type` (VARCHAR(100), NOT NULL)
- `resource_id` (VARCHAR(100))
- `details` (JSONB, DEFAULT '{}')
- `ip_address` (VARCHAR(100))
- `user_agent` (TEXT)
- `created_at` (TIMESTAMPTZ, DEFAULT now())

### 1.5 `agents`
Autonomous voice bot definitions.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `bolna_agent_id` (VARCHAR(100)) — External Bolna UUID
- `name` (VARCHAR(255), NOT NULL)
- `description` (TEXT)
- `objective` (TEXT)
- `agent_type` (VARCHAR(50), DEFAULT 'sales')
- `agent_mode` (VARCHAR(50), DEFAULT 'OUTBOUND', CHECK IN ('INBOUND', 'OUTBOUND'))
- `is_active` (BOOLEAN, DEFAULT TRUE)
- `sync_status` (VARCHAR(50), DEFAULT 'DRAFT', CHECK IN ('DRAFT', 'SYNCED', 'FAILED', 'PENDING'))
- `canonical_config` (JSONB, DEFAULT '{}')
- `prompt_canvas` (TEXT)
- `primary_language` (VARCHAR(50), DEFAULT 'hi-IN')
- `supported_languages` (JSONB, DEFAULT '["hi-IN", "en-IN"]')
- `voice_provider` (VARCHAR(50), DEFAULT 'elevenlabs')
- `voice_id` (VARCHAR(100), DEFAULT 'swara')
- `voice_gender` (VARCHAR(20), DEFAULT 'Female')
- `llm_provider` (VARCHAR(50), DEFAULT 'openai')
- `llm_model` (VARCHAR(100), DEFAULT 'gpt-4.1-mini')
- `last_synced_at` (TIMESTAMPTZ)
- `sync_error` (TEXT)
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.6 `agent_versions`
Versioned immutable snapshots of agent configurations.
- `id` (VARCHAR(100), PK)
- `agent_id` (VARCHAR(100), FK -> `agents.id` ON DELETE CASCADE)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `version_number` (INT, NOT NULL)
- `bolna_version_id` (VARCHAR(100))
- `config_snapshot` (JSONB, NOT NULL)
- `changelog` (TEXT)
- `is_published` (BOOLEAN, DEFAULT FALSE)
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- Unique constraint: `(agent_id, version_number)`

### 1.7 `campaigns`
Calling campaigns and concurrency orchestration.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `agent_id` (VARCHAR(100), FK -> `agents.id`)
- `name` (VARCHAR(255), NOT NULL)
- `status` (VARCHAR(50), CHECK IN ('DRAFT', 'SCHEDULED', 'RUNNING', 'PAUSED', 'COMPLETED', 'CANCELLED'))
- `schedule_type` (VARCHAR(50), DEFAULT 'IMMEDIATE')
- `start_time` (TIMESTAMPTZ)
- `end_time` (TIMESTAMPTZ)
- `concurrency_limit` (INT, DEFAULT 5)
- `retry_limit` (INT, DEFAULT 2)
- `total_leads` (INT, DEFAULT 0)
- `completed_leads` (INT, DEFAULT 0)
- `success_count` (INT, DEFAULT 0)
- `config` (JSONB, DEFAULT '{}')
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.8 `leads`
Contact records and dynamic variable bags.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `campaign_id` (VARCHAR(100), FK -> `campaigns.id`)
- `full_name` (VARCHAR(255), NOT NULL)
- `phone_e164` (VARCHAR(50), NOT NULL)
- `email` (VARCHAR(255))
- `status` (VARCHAR(50), DEFAULT 'NEW', CHECK IN ('NEW', 'QUEUED', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'NOT_INTERESTED', 'NEEDS_REVIEW', 'DNC'))
- `dynamic_variables` (JSONB, DEFAULT '{}')
- `metadata` (JSONB, DEFAULT '{}')
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.9 `call_records`
Detailed call execution lifecycle and analytics.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `campaign_id` (VARCHAR(100), FK -> `campaigns.id`)
- `agent_id` (VARCHAR(100), FK -> `agents.id`)
- `lead_id` (VARCHAR(100), FK -> `leads.id`)
- `bolna_execution_id` (VARCHAR(100), UNIQUE)
- `direction` (VARCHAR(20), CHECK IN ('INBOUND', 'OUTBOUND'))
- `status` (VARCHAR(50), CHECK IN ('INITIATED', 'RINGING', 'CONNECTED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'REJECTED', 'BUSY', 'NO_ANSWER', 'CANCELLED'))
- `recipient_phone` (VARCHAR(50), NOT NULL)
- `caller_phone` (VARCHAR(50))
- `start_time` (TIMESTAMPTZ)
- `end_time` (TIMESTAMPTZ)
- `duration_seconds` (INT, DEFAULT 0)
- `billable_seconds` (INT, DEFAULT 0)
- `billable_amount_inr` (NUMERIC(10, 4), DEFAULT 0.0000)
- `provider_cost` (NUMERIC(10, 4), DEFAULT 0.0000)
- `recording_url` (TEXT)
- `transcript_text` (TEXT)
- `transcript_json` (JSONB, DEFAULT '[]')
- `extraction_data` (JSONB, DEFAULT '{}')
- `qualification_status` (VARCHAR(50), CHECK IN ('HOT', 'WARM', 'COLD', 'NOT_INTERESTED', 'NEEDS_REVIEW', 'UNKNOWN'))
- `sentiment` (VARCHAR(50))
- `intent` (VARCHAR(100))
- `termination_reason` (VARCHAR(100))
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.10 `credit_transactions`
Decimal-safe financial ledger.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `call_record_id` (VARCHAR(100), FK -> `call_records.id`)
- `type` (VARCHAR(50), CHECK IN ('TOPUP', 'RESERVATION', 'SETTLEMENT', 'RELEASE', 'REFUND', 'ADJUSTMENT'))
- `amount_inr` (NUMERIC(12, 4), NOT NULL)
- `balance_after_inr` (NUMERIC(12, 4), NOT NULL)
- `reference_id` (VARCHAR(100))
- `description` (TEXT, NOT NULL)
- `metadata` (JSONB, DEFAULT '{}')
- `created_at` (TIMESTAMPTZ, DEFAULT now())

### 1.11 `appointments`
Calendar bookings and confirmations.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `lead_id` (VARCHAR(100), FK -> `leads.id`)
- `call_record_id` (VARCHAR(100), FK -> `call_records.id`)
- `title` (VARCHAR(255), NOT NULL)
- `description` (TEXT)
- `start_time` (TIMESTAMPTZ, NOT NULL)
- `end_time` (TIMESTAMPTZ, NOT NULL)
- `status` (VARCHAR(50), CHECK IN ('SCHEDULED', 'CONFIRMED', 'CANCELLED', 'RESCHEDULED'))
- `meeting_link` (TEXT)
- `calendar_event_id` (VARCHAR(255))
- `attendee_name` (VARCHAR(255))
- `attendee_email` (VARCHAR(255))
- `attendee_phone` (VARCHAR(50))
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())

### 1.12 `knowledge_documents`
Organization knowledge base documents.
- `id` (VARCHAR(100), PK)
- `organization_id` (VARCHAR(100), FK -> `organizations.id` ON DELETE CASCADE)
- `title` (VARCHAR(255), NOT NULL)
- `file_name` (VARCHAR(255))
- `file_type` (VARCHAR(50))
- `file_size` (INT)
- `status` (VARCHAR(50), CHECK IN ('PROCESSING', 'INDEXED', 'FAILED'))
- `content_text` (TEXT, NOT NULL)
- `metadata` (JSONB, DEFAULT '{}')
- `created_at` (TIMESTAMPTZ, DEFAULT now())
- `updated_at` (TIMESTAMPTZ, DEFAULT now())
