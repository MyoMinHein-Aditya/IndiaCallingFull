-- =============================================================================
-- INDIA CALLING V2 — PRODUCTION POSTGRESQL MULTI-TENANT SCHEMA
-- =============================================================================

DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
  CREATE EXTENSION IF NOT EXISTS "pgcrypto";
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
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
    billing_mode VARCHAR(30) DEFAULT 'POSTPAID',
    billing_cycle VARCHAR(20) DEFAULT 'MONTHLY',
    credit_limit_inr NUMERIC(12, 4) DEFAULT 25000.0000,
    unbilled_usage_inr NUMERIC(12, 4) DEFAULT 0.0000,
    calling_suspended BOOLEAN DEFAULT FALSE,
    suspension_reason TEXT,
    support_category VARCHAR(50),
    support_charge_inr NUMERIC(10, 2) DEFAULT 0.00,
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
    hangup_message TEXT DEFAULT 'धन्यवाद जी, आपका दिन शुभ रहे।',
    transfer_prompt TEXT DEFAULT 'बिल्कुल जी, मैं आपकी कॉल हमारी sales team से connect करवा देती हूँ। एक पल रुकिए।',
    transfer_number VARCHAR(50) DEFAULT '+919876543210',
    prompt_version INT NOT NULL DEFAULT 1,
    temperature NUMERIC(3, 2) NOT NULL DEFAULT 0.20,
    azure_deployment VARCHAR(100) DEFAULT 'gpt-4.1-mini',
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
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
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
    project_id VARCHAR(100),
    full_name VARCHAR(255) NOT NULL,
    phone_e164 VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'QUEUED', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'HANDOFF', 'WON', 'LOST', 'NOT_INTERESTED', 'NEEDS_REVIEW', 'DNC')),
    qualification_status VARCHAR(50) DEFAULT 'UNQUALIFIED' CHECK (qualification_status IN ('HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED', 'APPOINTMENT_REQUESTED', 'NOT_INTERESTED', 'UNQUALIFIED', 'NEEDS_REVIEW')),
    consent_status VARCHAR(50) DEFAULT 'PENDING_CONSENT' CHECK (consent_status IN ('CONSENT_GRANTED', 'PENDING_CONSENT', 'REVOKED', 'EXEMPT')),
    consent_recorded_at TIMESTAMPTZ,
    consent_source VARCHAR(100),
    source VARCHAR(100) DEFAULT 'MANUAL',
    notes TEXT,
    custom_message TEXT,
    call_attempts INT NOT NULL DEFAULT 0,
    last_dispatched_at TIMESTAMPTZ,
    dynamic_variables JSONB DEFAULT '{}'::jsonb,
    metadata JSONB DEFAULT '{}'::jsonb,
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

-- 9. CALL RECORDS TABLE
CREATE TABLE IF NOT EXISTS public.call_records (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    campaign_id VARCHAR(100) REFERENCES public.campaigns(id) ON DELETE SET NULL,
    project_id VARCHAR(100),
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
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    dispatch_accepted_at TIMESTAMPTZ,
    call_started_at TIMESTAMPTZ,
    call_ended_at TIMESTAMPTZ,
    billing_stopped_at TIMESTAMPTZ,
    billable_duration_seconds INT NOT NULL DEFAULT 0,
    billable_minutes INT NOT NULL DEFAULT 0,
    rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.5000,
    customer_charge_paise INT NOT NULL DEFAULT 0,
    provider_cost_paise INT NOT NULL DEFAULT 0,
    bolna_duration_seconds INT NOT NULL DEFAULT 0,
    duration_discrepancy_seconds INT NOT NULL DEFAULT 0,
    sync_status VARCHAR(50) DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'SYNCED')),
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
    agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL,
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
    status VARCHAR(50) NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'TENTATIVE', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'SCHEDULED')),
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    duration_minutes INT NOT NULL DEFAULT 30,
    meeting_link TEXT,
    calendar_event_id VARCHAR(255),
    calendar_sync_status VARCHAR(50) NOT NULL DEFAULT 'NOT_CONFIGURED',
    calendar_synced_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    attendee_name VARCHAR(255),
    attendee_email VARCHAR(255),
    attendee_phone VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);



-- 11B. CALENDAR SETTINGS TABLE
CREATE TABLE IF NOT EXISTS public.calendar_settings (
    organization_id VARCHAR(100) PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    working_days JSONB NOT NULL DEFAULT '[1,2,3,4,5,6]'::jsonb,
    sunday_available BOOLEAN NOT NULL DEFAULT false,
    working_hours_start VARCHAR(10) NOT NULL DEFAULT '09:30',
    working_hours_end VARCHAR(10) NOT NULL DEFAULT '18:30',
    slot_duration_minutes INT NOT NULL DEFAULT 30,
    allow_holiday_booking BOOLEAN NOT NULL DEFAULT false,
    custom_holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
    custom_blocked_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
    google_calendar_connected BOOLEAN NOT NULL DEFAULT false,
    google_calendar_id VARCHAR(255),
    google_calendar_auth JSONB NOT NULL DEFAULT '{}'::jsonb,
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


-- 16. CRM OUTGOING WEBHOOK CONFIGURATIONS
CREATE TABLE IF NOT EXISTS public.crm_webhook_configs (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL DEFAULT 'Primary CRM Webhook',
    url TEXT NOT NULL,
    secret_encrypted TEXT NOT NULL,
    secret_prefix VARCHAR(50) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    events JSONB NOT NULL DEFAULT '["lead.created", "call.completed", "appointment.created"]'::jsonb,
    rate_limit_per_minute INT NOT NULL DEFAULT 60,
    consecutive_failures INT NOT NULL DEFAULT 0,
    last_delivery_at TIMESTAMPTZ,
    last_delivery_status VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_crm_webhook_org UNIQUE (organization_id)
);

-- 17. CRM OUTGOING WEBHOOK DELIVERIES
CREATE TABLE IF NOT EXISTS public.crm_webhook_deliveries (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    config_id VARCHAR(100) REFERENCES public.crm_webhook_configs(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    event_id VARCHAR(100) NOT NULL,
    destination_url TEXT NOT NULL,
    request_headers JSONB NOT NULL,
    request_payload JSONB NOT NULL,
    response_status INT,
    response_headers JSONB,
    response_body TEXT,
    duration_ms INT,
    status VARCHAR(50) NOT NULL CHECK (status IN ('DELIVERED', 'FAILED', 'PENDING_RETRY')),
    attempt_number INT NOT NULL DEFAULT 1,
    max_attempts INT NOT NULL DEFAULT 3,
    next_retry_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_org ON public.crm_webhook_deliveries(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_event ON public.crm_webhook_deliveries(event_id);
CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_retry ON public.crm_webhook_deliveries(status, next_retry_at);

-- 18. USER NOTIFICATION PREFERENCES
CREATE TABLE IF NOT EXISTS public.user_notification_preferences (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    in_app_campaigns BOOLEAN NOT NULL DEFAULT true,
    in_app_calls BOOLEAN NOT NULL DEFAULT true,
    in_app_appointments BOOLEAN NOT NULL DEFAULT true,
    in_app_billing BOOLEAN NOT NULL DEFAULT true,
    in_app_integrations BOOLEAN NOT NULL DEFAULT true,
    email_campaigns BOOLEAN NOT NULL DEFAULT false,
    email_calls BOOLEAN NOT NULL DEFAULT false,
    email_appointments BOOLEAN NOT NULL DEFAULT true,
    email_billing BOOLEAN NOT NULL DEFAULT true,
    email_integrations BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_user_org_notification_pref UNIQUE (user_id, organization_id)
);

-- 19. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL CHECK (category IN ('CAMPAIGN', 'CALL', 'APPOINTMENT', 'BILLING', 'INTEGRATION', 'SYSTEM')),
    type VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'INFO' CHECK (priority IN ('INFO', 'WARNING', 'CRITICAL', 'SUCCESS')),
    link VARCHAR(255),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_read BOOLEAN NOT NULL DEFAULT false,
    read_at TIMESTAMPTZ,
    idempotency_key VARCHAR(255),
    email_status VARCHAR(50) NOT NULL DEFAULT 'NOT_CONFIGURED' CHECK (email_status IN ('NOT_CONFIGURED', 'PENDING', 'SENT', 'FAILED', 'DISABLED_BY_PREFERENCE')),
    email_sent_at TIMESTAMPTZ,
    email_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_org_read ON public.notifications(organization_id, user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_org_unread ON public.notifications(organization_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_category ON public.notifications(category);
CREATE INDEX IF NOT EXISTS idx_notifications_idempotency ON public.notifications(organization_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 20. ORGANIZATION COMPLIANCE SETTINGS (TRAI/TCCCPR & DPDP ACT 2023)
CREATE TABLE IF NOT EXISTS public.organization_compliance_settings (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    dlt_entity_id VARCHAR(100),
    dlt_telemarketer_id VARCHAR(100),
    dlt_header_id VARCHAR(20),
    dlt_registration_status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (dlt_registration_status IN ('REGISTERED', 'PENDING', 'NOT_REGISTERED', 'EXEMPT_INTERNAL')),
    ai_disclosure_enabled BOOLEAN NOT NULL DEFAULT true,
    ai_disclosure_text TEXT NOT NULL DEFAULT 'Namaste, this is an automated AI calling assistant from {{organization_name}}.',
    call_recording_notice_enabled BOOLEAN NOT NULL DEFAULT true,
    call_recording_notice_text TEXT NOT NULL DEFAULT 'This call is recorded for quality, service training, and regulatory compliance purposes.',
    recording_consent_mode VARCHAR(50) NOT NULL DEFAULT 'MANDATORY_NOTICE' CHECK (recording_consent_mode IN ('MANDATORY_NOTICE', 'EXPLICIT_OPT_IN')),
    default_calling_category VARCHAR(50) NOT NULL DEFAULT 'SERVICE_IMPLICIT' CHECK (default_calling_category IN ('TRANSACTIONAL', 'SERVICE_IMPLICIT', 'SERVICE_EXPLICIT', 'PROMOTIONAL')),
    enforce_trai_hours BOOLEAN NOT NULL DEFAULT true,
    sunday_calling_enabled BOOLEAN NOT NULL DEFAULT false,
    national_holidays_restricted BOOLEAN NOT NULL DEFAULT true,
    data_retention_days INT NOT NULL DEFAULT 180,
    telephony_cdr_statutory_retention_days INT NOT NULL DEFAULT 730,
    dpdp_dpo_contact VARCHAR(255),
    legal_disclaimer_acknowledged BOOLEAN NOT NULL DEFAULT true,
    regulatory_review_flagged BOOLEAN NOT NULL DEFAULT false,
    regulatory_review_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_org_compliance_settings UNIQUE (organization_id)
);

-- 21. COMPLIANCE SUPPRESSION & DND LIST
CREATE TABLE IF NOT EXISTS public.compliance_suppression_list (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    phone VARCHAR(50) NOT NULL,
    reason VARCHAR(100) NOT NULL DEFAULT 'CUSTOMER_OPT_OUT' CHECK (reason IN ('CUSTOMER_OPT_OUT', 'TRAI_DND_REGISTRY', 'VOICE_KEYPRESS_STOP', 'LEGAL_REQUEST', 'ADMIN_ACTION')),
    source VARCHAR(100) NOT NULL DEFAULT 'MANUAL' CHECK (source IN ('MANUAL', 'CALL_OPT_OUT', 'API', 'CSV_IMPORT', 'CUSTOMER_PORTAL')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_org_phone_suppression UNIQUE (organization_id, phone)
);

-- 22. COMPLIANCE DELETION REQUESTS (DPDP RIGHT TO ERASURE)
CREATE TABLE IF NOT EXISTS public.compliance_deletion_requests (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    requested_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    customer_phone VARCHAR(50) NOT NULL,
    customer_email VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED')),
    reason TEXT NOT NULL,
    rejection_reason TEXT,
    statutory_retention_notes TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 23. COMPLIANCE CONSENT RECORDS
CREATE TABLE IF NOT EXISTS public.compliance_consent_records (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE SET NULL,
    phone VARCHAR(50) NOT NULL,
    consent_status VARCHAR(50) NOT NULL CHECK (consent_status IN ('CONSENT_GRANTED', 'PENDING_CONSENT', 'REVOKED', 'EXPIRED')),
    consent_source VARCHAR(100) NOT NULL,
    consent_scope VARCHAR(100) NOT NULL DEFAULT 'SERVICE_AND_PROMOTIONAL',
    proof_reference VARCHAR(255),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    expires_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_suppression_org_phone ON public.compliance_suppression_list(organization_id, phone);
CREATE INDEX IF NOT EXISTS idx_deletion_requests_org_status ON public.compliance_deletion_requests(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_consent_records_org_phone ON public.compliance_consent_records(organization_id, phone, consent_status);

-- 24. AI MANAGER CONVERSATIONS
CREATE TABLE IF NOT EXISTS public.ai_conversations (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'AI Conversation',
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED', 'DELETED')),
    context JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 25. AI MANAGER MESSAGES
CREATE TABLE IF NOT EXISTS public.ai_messages (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    conversation_id VARCHAR(100) NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('system', 'user', 'assistant', 'tool')),
    content TEXT NOT NULL,
    tool_calls JSONB DEFAULT '[]'::jsonb,
    tool_call_id VARCHAR(100),
    name VARCHAR(100),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 10B. BILLING LEDGER (INDEPENDENT FINANCIAL LEDGER)
CREATE TABLE IF NOT EXISTS public.billing_ledger (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    call_id VARCHAR(100) REFERENCES public.call_records(id) ON DELETE SET NULL,
    provider VARCHAR(50) NOT NULL DEFAULT 'bolna',
    provider_execution_id VARCHAR(100) UNIQUE,
    transaction_type VARCHAR(50) NOT NULL DEFAULT 'CALL_USAGE',
    call_type VARCHAR(50) DEFAULT 'OUTBOUND',
    dispatch_accepted_at TIMESTAMPTZ,
    billing_stopped_at TIMESTAMPTZ,
    billable_duration_seconds INT NOT NULL DEFAULT 0,
    billable_minutes INT NOT NULL DEFAULT 0,
    rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.5000,
    amount_paise INT NOT NULL DEFAULT 0,
    amount_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
    provider_cost_paise INT NOT NULL DEFAULT 0,
    provider_cost_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    idempotency_key VARCHAR(100) UNIQUE,
    reversal_reference_id VARCHAR(100),
    invoice_id VARCHAR(100),
    billing_status VARCHAR(30) DEFAULT 'UNBILLED',
    call_charge_paise INT NOT NULL DEFAULT 0,
    billing_finalized_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    description TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_billing_ledger_org ON public.billing_ledger(organization_id, created_at);
CREATE INDEX IF NOT EXISTS idx_billing_ledger_exec ON public.billing_ledger(provider_execution_id);
CREATE INDEX IF NOT EXISTS idx_billing_ledger_call ON public.billing_ledger(call_id);
CREATE INDEX IF NOT EXISTS idx_billing_ledger_user ON public.billing_ledger(user_id);

-- 26. AI MANAGER PENDING ACTIONS & APPROVALS
CREATE TABLE IF NOT EXISTS public.ai_pending_actions (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    conversation_id VARCHAR(100) NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
    tool_name VARCHAR(100) NOT NULL,
    tool_params JSONB NOT NULL DEFAULT '{}'::jsonb,
    preview_summary TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'EXECUTED', 'FAILED')),
    idempotency_key VARCHAR(100) UNIQUE,
    execution_result JSONB,
    error_message TEXT,
    executed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_org ON public.ai_conversations(organization_id, user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_org ON public.ai_messages(organization_id);
CREATE INDEX IF NOT EXISTS idx_ai_pending_actions_org ON public.ai_pending_actions(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_ai_pending_actions_conv ON public.ai_pending_actions(conversation_id);

-- 27. PLATFORM SETTINGS
CREATE TABLE IF NOT EXISTS public.platform_settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_by VARCHAR(100)
);

INSERT INTO public.platform_settings (key, value) VALUES
    ('max_organizations_capacity', '100'::jsonb),
    ('default_telephony_rate_per_min', '3.50'::jsonb),
    ('calling_window', '{"start": "09:00", "end": "21:00", "timezone": "Asia/Kolkata"}'::jsonb),
    ('auto_suspension_overdue_days', '7'::jsonb),
    ('platform_mode', '"PRODUCTION"'::jsonb),
    ('maintenance_mode', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

