-- =============================================================================
-- INDIA CALLING V2 — PRODUCTION POSTGRESQL MULTI-TENANT SCHEMA
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 8a. LEAD ACTIVITIES TABLE
CREATE TABLE IF NOT EXISTS public.lead_activities (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    activity_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    performed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 8b. LEAD NOTES TABLE
CREATE TABLE IF NOT EXISTS public.lead_notes (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. ORGANIZATIONS TABLE (TENANTS)
CREATE TABLE IF NOT EXISTS public.organizations (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    slug VARCHAR(100) UNIQUE NOT NULL,
    industry VARCHAR(100) NOT NULL, -- Business category, immutable after creation
    business_category VARCHAR(100),
    display_name VARCHAR(255),
    description TEXT,
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    website VARCHAR(255),
    address TEXT,
    logo_url TEXT,
    telephony_rate_per_min NUMERIC(10, 2) NOT NULL DEFAULT 3.50,
    balance_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
    reserved_balance_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    business_profile JSONB DEFAULT '{}'::jsonb,
    phone_config JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. ORGANIZATION MEMBERSHIP & RBAC
CREATE TABLE IF NOT EXISTS public.organization_members (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('ORGANIZATION_OWNER', 'ORGANIZATION_ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER')),
    permissions JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_org_user UNIQUE (organization_id, user_id)
);

-- 4. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(100),
    details JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(100),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. AGENTS TABLE
CREATE TABLE IF NOT EXISTS public.agents (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    parent_agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL,
    is_subagent BOOLEAN NOT NULL DEFAULT FALSE,
    agent_role VARCHAR(100) DEFAULT 'PRIMARY',
    bolna_agent_id VARCHAR(100),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    objective TEXT,
    agent_type VARCHAR(50) DEFAULT 'sales',
    agent_mode VARCHAR(50) NOT NULL DEFAULT 'OUTBOUND' CHECK (agent_mode IN ('INBOUND', 'OUTBOUND')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sync_status VARCHAR(50) NOT NULL DEFAULT 'DRAFT' CHECK (sync_status IN ('DRAFT', 'SYNCED', 'PENDING', 'FAILED', 'MISMATCH', 'UNSUPPORTED', 'UNVERIFIABLE')),
    canonical_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    prompt_canvas TEXT,
    raw_prompt TEXT,
    inbound_welcome_message TEXT,
    outbound_welcome_message TEXT,
    pronunciation_dict JSONB DEFAULT '{}'::jsonb,
    calendar_settings JSONB DEFAULT '{}'::jsonb,
    extraction_schema JSONB DEFAULT '[]'::jsonb,
    primary_language VARCHAR(50) NOT NULL DEFAULT 'hi-IN',
    supported_languages JSONB DEFAULT '["hi-IN", "en-IN"]'::jsonb,
    voice_provider VARCHAR(50) DEFAULT 'elevenlabs',
    voice_id VARCHAR(100) DEFAULT 'swara',
    voice_gender VARCHAR(20) DEFAULT 'Female',
    llm_provider VARCHAR(50) DEFAULT 'openai',
    llm_model VARCHAR(100) DEFAULT 'gpt-4.1-mini',
    last_synced_at TIMESTAMPTZ,
    sync_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 6. AGENT CONFIGURATION VERSIONS
CREATE TABLE IF NOT EXISTS public.agent_versions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    agent_id VARCHAR(100) NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    bolna_version_id VARCHAR(100),
    config_snapshot JSONB NOT NULL,
    changelog TEXT,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_agent_version UNIQUE (agent_id, version_number)
);

-- 7. CAMPAIGNS TABLE
CREATE TABLE IF NOT EXISTS public.campaigns (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    agent_id VARCHAR(100) NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
    name VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'RUNNING', 'PAUSED', 'COMPLETED', 'CANCELLED')),
    schedule_type VARCHAR(50) DEFAULT 'IMMEDIATE',
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    concurrency_limit INT NOT NULL DEFAULT 5,
    retry_limit INT NOT NULL DEFAULT 2,
    total_leads INT NOT NULL DEFAULT 0,
    completed_leads INT NOT NULL DEFAULT 0,
    success_count INT NOT NULL DEFAULT 0,
    calling_days JSONB DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"]'::jsonb,
    daily_start_time VARCHAR(10) DEFAULT '09:00',
    daily_end_time VARCHAR(10) DEFAULT '21:00',
    max_attempts_per_lead INT NOT NULL DEFAULT 2,
    retry_delay_minutes INT NOT NULL DEFAULT 60,
    retry_on_unanswered BOOLEAN NOT NULL DEFAULT TRUE,
    retry_on_busy BOOLEAN NOT NULL DEFAULT TRUE,
    retry_on_failed BOOLEAN NOT NULL DEFAULT FALSE,
    config JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 8. LEADS TABLE
CREATE TABLE IF NOT EXISTS public.leads (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    campaign_id VARCHAR(100) REFERENCES public.campaigns(id) ON DELETE SET NULL,
    full_name VARCHAR(255) NOT NULL,
    phone_e164 VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'QUEUED', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'NOT_INTERESTED', 'NEEDS_REVIEW', 'DNC')),
    qualification_status VARCHAR(50) DEFAULT 'UNQUALIFIED' CHECK (qualification_status IN ('HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED', 'APPOINTMENT_REQUESTED', 'NOT_INTERESTED', 'UNQUALIFIED', 'NEEDS_REVIEW')),
    consent_status VARCHAR(50) DEFAULT 'PENDING_CONSENT' CHECK (consent_status IN ('CONSENT_GRANTED', 'PENDING_CONSENT', 'REVOKED', 'EXEMPT')),
    consent_recorded_at TIMESTAMPTZ,
    consent_source VARCHAR(100),
    source VARCHAR(100) DEFAULT 'MANUAL',
    notes TEXT,
    call_attempts INT NOT NULL DEFAULT 0,
    last_dispatched_at TIMESTAMPTZ,
    dynamic_variables JSONB DEFAULT '{}'::jsonb,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 9. CALL RECORDS TABLE
CREATE TABLE IF NOT EXISTS public.call_records (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    campaign_id VARCHAR(100) REFERENCES public.campaigns(id) ON DELETE SET NULL,
    agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL,
    lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE SET NULL,
    bolna_execution_id VARCHAR(100) UNIQUE,
    direction VARCHAR(20) NOT NULL DEFAULT 'OUTBOUND' CHECK (direction IN ('INBOUND', 'OUTBOUND')),
    call_type VARCHAR(50) DEFAULT 'OUTBOUND',
    status VARCHAR(50) NOT NULL DEFAULT 'INITIATED' CHECK (status IN ('INITIATED', 'RINGING', 'CONNECTED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'REJECTED', 'BUSY', 'NO_ANSWER', 'CANCELLED')),
    recipient_phone VARCHAR(50) NOT NULL,
    caller_phone VARCHAR(50),
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    duration_seconds INT NOT NULL DEFAULT 0,
    billable_seconds INT NOT NULL DEFAULT 0,
    billable_amount_inr NUMERIC(10, 4) NOT NULL DEFAULT 0.0000,
    provider_cost NUMERIC(10, 4) NOT NULL DEFAULT 0.0000,
    recording_url TEXT,
    transcript_text TEXT,
    transcript_json JSONB DEFAULT '[]'::jsonb,
    summary TEXT,
    extraction_data JSONB DEFAULT '{}'::jsonb,
    qualification_status VARCHAR(50) DEFAULT 'UNKNOWN' CHECK (qualification_status IN ('HOT', 'WARM', 'COLD', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'CALLBACK_REQUIRED', 'APPOINTMENT_REQUESTED', 'UNQUALIFIED', 'INVALID_LEAD', 'QUALIFICATION_INCOMPLETE', 'NEEDS_REVIEW', 'UNKNOWN')),
    evidence_citations JSONB DEFAULT '[]'::jsonb,
    provider_metadata JSONB DEFAULT '{}'::jsonb,
    sync_status VARCHAR(50) DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED')),
    transfer_status VARCHAR(50),
    transfer_destination VARCHAR(50),
    sentiment VARCHAR(50),
    intent VARCHAR(100),
    termination_reason VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 10. FINANCIAL LEDGER & CREDIT TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.credit_transactions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    call_record_id VARCHAR(100) REFERENCES public.call_records(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('TOPUP', 'RESERVATION', 'SETTLEMENT', 'RELEASE', 'REFUND', 'ADJUSTMENT')),
    amount_inr NUMERIC(12, 4) NOT NULL,
    balance_after_inr NUMERIC(12, 4) NOT NULL,
    reference_id VARCHAR(100),
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 11. APPOINTMENTS TABLE
CREATE TABLE IF NOT EXISTS public.appointments (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE SET NULL,
    call_record_id VARCHAR(100) REFERENCES public.call_records(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'CONFIRMED', 'CANCELLED', 'RESCHEDULED')),
    meeting_link TEXT,
    calendar_event_id VARCHAR(255),
    attendee_name VARCHAR(255),
    attendee_email VARCHAR(255),
    attendee_phone VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 12. KNOWLEDGE BASE DOCUMENTS
CREATE TABLE IF NOT EXISTS public.knowledge_documents (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    file_name VARCHAR(255),
    file_type VARCHAR(50),
    file_size INT,
    status VARCHAR(50) NOT NULL DEFAULT 'INDEXED' CHECK (status IN ('PROCESSING', 'INDEXED', 'FAILED')),
    content_text TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 12b. KNOWLEDGE CHUNKS TABLE
CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    document_id VARCHAR(100) NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    chunk_text TEXT NOT NULL,
    token_count INT DEFAULT 0,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_doc_chunk UNIQUE (document_id, chunk_index)
);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc ON public.knowledge_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_org ON public.knowledge_chunks(organization_id);

-- INDEXES FOR MULTI-TENANT PERFORMANCE & ISOLATION
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON public.audit_logs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agents_org ON public.agents(organization_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_org ON public.campaigns(organization_id);
CREATE INDEX IF NOT EXISTS idx_leads_org ON public.leads(organization_id);
CREATE INDEX IF NOT EXISTS idx_call_records_org ON public.call_records(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_call_records_exec ON public.call_records(bolna_execution_id);
CREATE INDEX IF NOT EXISTS idx_credit_trans_org ON public.credit_transactions(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_org ON public.appointments(organization_id, start_time ASC);
CREATE INDEX IF NOT EXISTS idx_knowledge_docs_org ON public.knowledge_documents(organization_id);

-- 13. INVOICES TABLE
CREATE TABLE IF NOT EXISTS public.invoices (
    id VARCHAR(100) PRIMARY KEY,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    billing_cycle VARCHAR(20) DEFAULT 'MONTHLY',
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    total_calls INT DEFAULT 0,
    connected_calls INT DEFAULT 0,
    billable_seconds INT DEFAULT 0,
    billable_minutes INT DEFAULT 0,
    provider_cost_inr NUMERIC(12, 4) DEFAULT 0.0000,
    margin_amount_inr NUMERIC(12, 4) DEFAULT 0.0000,
    subtotal_inr NUMERIC(12, 4) DEFAULT 0.0000,
    tax_rate_percent NUMERIC(5, 2) DEFAULT 18.00,
    tax_inr NUMERIC(12, 4) DEFAULT 0.0000,
    tax_breakdown JSONB DEFAULT '[]'::jsonb,
    total_amount_inr NUMERIC(12, 4) DEFAULT 0.0000,
    amount_paid_inr NUMERIC(12, 4) DEFAULT 0.0000,
    outstanding_balance_inr NUMERIC(12, 4) DEFAULT 0.0000,
    status VARCHAR(30) DEFAULT 'ISSUED',
    issue_date TIMESTAMPTZ DEFAULT NOW(),
    due_date TIMESTAMPTZ NOT NULL,
    grace_period_end TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    payment_reference VARCHAR(100),
    itemized_charges JSONB DEFAULT '[]'::jsonb,
    pricing_snapshot JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. ADMIN PRICING CONFIGURATION
CREATE TABLE IF NOT EXISTS public.billing_pricing_configs (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) REFERENCES public.organizations(id) ON DELETE CASCADE,
    margin_per_minute_inr NUMERIC(10, 4) NOT NULL DEFAULT 1.0000,
    billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY',
    payment_terms_days INT NOT NULL DEFAULT 7,
    grace_period_days INT NOT NULL DEFAULT 3,
    tax_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
    tax_type VARCHAR(50) NOT NULL DEFAULT 'GST_18',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 15. INVOICE PAYMENTS LEDGER
CREATE TABLE IF NOT EXISTS public.invoice_payments (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    invoice_id VARCHAR(100) NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    amount_inr NUMERIC(12, 4) NOT NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'NEFT',
    payment_reference VARCHAR(100) NOT NULL,
    notes TEXT,
    recorded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_invoices_org ON public.invoices(organization_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice ON public.invoice_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_org ON public.invoice_payments(organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_tx_unique_settlement ON public.credit_transactions (call_record_id, type) WHERE type = 'SETTLEMENT' AND call_record_id IS NOT NULL;
