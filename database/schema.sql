-- ============================================================================
-- FlowPilot AI - Relational Database Schema Architecture
-- Target Dialect: PostgreSQL 15+
--
-- Architectural Principles:
-- 1. Multi-Tenant Isolation: Every tenant-owned entity includes `business_id`
--    with foreign key constraints and Row-Level Security (RLS) enforcement.
-- 2. Security by Design: Credentials & webhook secrets must be stored
--    encrypted using AES-GCM (pgenrypto/KMS). No plaintext passwords or tokens.
-- 3. WhatsApp Compliance: Strict tracking of opt-in consent, opt-out requests,
--    and the Meta 24-hour customer service window (`session_expires_at`).
-- 4. Audit & Observability: Immutable audit logs and execution telemetry.
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

CREATE TYPE member_role AS ENUM (
    'owner',
    'admin',
    'manager',
    'agent',
    'viewer'
);

CREATE TYPE integration_provider AS ENUM (
    'meta_cloud_api',
    'meta_on_premises',
    'twilio_whatsapp'
);

CREATE TYPE integration_status AS ENUM (
    'pending_verification',
    'connected',
    'degraded',
    'disconnected',
    'revoked'
);

CREATE TYPE consent_status AS ENUM (
    'opted_in',
    'opted_out',
    'pending_consent',
    'expired'
);

CREATE TYPE conversation_status AS ENUM (
    'active',
    'waiting_on_customer',
    'waiting_on_agent',
    'resolved',
    'archived'
);

CREATE TYPE conversation_priority AS ENUM (
    'low',
    'medium',
    'high',
    'urgent'
);

CREATE TYPE message_direction AS ENUM (
    'inbound',
    'outbound'
);

CREATE TYPE message_type AS ENUM (
    'text',
    'template',
    'image',
    'document',
    'audio',
    'video',
    'interactive_button',
    'interactive_list',
    'location',
    'contacts'
);

CREATE TYPE message_delivery_status AS ENUM (
    'queued',
    'sending',
    'sent',
    'delivered',
    'read',
    'failed'
);

CREATE TYPE lead_status AS ENUM (
    'new',
    'interested',
    'follow_up',
    'converted',
    'lost'
);

CREATE TYPE kb_category AS ENUM (
    'course_info',
    'pricing_and_fees',
    'batch_timings',
    'services',
    'faq',
    'policy_and_terms',
    'promotions'
);

CREATE TYPE automation_trigger_type AS ENUM (
    'first_enquiry_received',
    'keyword_match',
    'intent_detected',
    'lead_status_changed',
    'no_response_timeout',
    'scheduled_followup',
    'conversation_resolved'
);

CREATE TYPE execution_status AS ENUM (
    'pending',
    'running',
    'completed',
    'failed',
    'skipped',
    'cancelled'
);

-- ============================================================================
-- 1. USERS TABLE
-- Global platform user identity. Supports SSO, passwordless, and credential auth.
-- Passwords must ALWAYS be hashed using Argon2id or bcrypt before storage.
-- ============================================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NULL, -- NULL when authenticating purely via OAuth / SSO
    full_name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(30) NULL,
    avatar_url TEXT NULL,
    auth_provider VARCHAR(50) NOT NULL DEFAULT 'credentials', -- credentials, google, meta
    provider_user_id VARCHAR(255) NULL,
    is_superadmin BOOLEAN NOT NULL DEFAULT FALSE,
    is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_verified_at TIMESTAMPTZ NULL,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    onboarding_status VARCHAR(50) NOT NULL DEFAULT 'onboarding_pending', -- onboarding_pending, meta_connected, whatsapp_sharing_setup_completed, disconnected
    last_sign_in_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_auth_provider ON users(auth_provider, provider_user_id);

-- ============================================================================
-- 2. BUSINESSES TABLE (TENANT ROOT)
-- Core multi-tenant boundary. Each business represents an institute, salon, or shop.
-- ============================================================================
CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    industry_type VARCHAR(50) NOT NULL DEFAULT 'coaching_institute', -- coaching_institute, salon, retail, healthcare, etc.
    website_url TEXT NULL,
    support_email VARCHAR(255) NULL,
    support_phone VARCHAR(30) NULL,
    timezone VARCHAR(50) NOT NULL DEFAULT 'UTC',
    default_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    subscription_plan VARCHAR(30) NOT NULL DEFAULT 'starter', -- starter, growth, business, enterprise
    subscription_status VARCHAR(30) NOT NULL DEFAULT 'trialing', -- trialing, active, past_due, canceled
    trial_ends_at TIMESTAMPTZ NULL,
    max_active_agents INT NOT NULL DEFAULT 2,
    monthly_conversation_limit INT NOT NULL DEFAULT 1000,
    ai_auto_reply_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ai_confidence_threshold NUMERIC(3, 2) NOT NULL DEFAULT 0.75, -- Threshold below which human escalation triggers
    settings JSONB NOT NULL DEFAULT '{}'::jsonb, -- Business hours, welcome messages, fallback rules
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_businesses_slug ON businesses(slug);
CREATE INDEX idx_businesses_subscription_plan ON businesses(subscription_plan, subscription_status);

-- ============================================================================
-- 3. BUSINESS_MEMBERS TABLE (RBAC)
-- Maps users to businesses with role-based permissions.
-- ============================================================================
CREATE TABLE business_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role member_role NOT NULL DEFAULT 'agent',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    invited_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    invited_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    joined_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_business_member UNIQUE (business_id, user_id)
);

CREATE INDEX idx_business_members_business ON business_members(business_id);
CREATE INDEX idx_business_members_user ON business_members(user_id);
CREATE INDEX idx_business_members_role ON business_members(business_id, role);

-- ============================================================================
-- 4. MESSAGING_INTEGRATIONS TABLE
-- Stores official Meta WhatsApp Business Platform connection credentials.
-- CRITICAL SECURITY REQUIREMENT:
-- API tokens, webhook secrets, and private keys MUST be encrypted at application
-- level (using envelope encryption / KMS) before inserting into database.
-- ============================================================================
CREATE TABLE messaging_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    provider integration_provider NOT NULL DEFAULT 'meta_cloud_api',
    status integration_status NOT NULL DEFAULT 'pending_verification',
    display_phone_number VARCHAR(30) NOT NULL, -- e.g. +1 555 123 4567
    verified_name VARCHAR(150) NULL, -- Official WhatsApp verified business name
    waba_id VARCHAR(100) NOT NULL, -- Meta WhatsApp Business Account ID
    phone_number_id VARCHAR(100) NOT NULL, -- Meta Phone Number ID
    app_id VARCHAR(100) NULL, -- Meta Developer App ID
    -- Encrypted tokens (never stored in plaintext):
    encrypted_system_user_token BYTEA NULL,
    encrypted_webhook_secret BYTEA NULL,
    token_expires_at TIMESTAMPTZ NULL,
    webhook_callback_url TEXT NULL,
    webhook_verify_token_hash VARCHAR(255) NULL,
    quality_rating VARCHAR(30) DEFAULT 'UNKNOWN', -- GREEN, YELLOW, RED as reported by Meta
    messaging_limit_tier VARCHAR(30) DEFAULT 'TIER_1K', -- 1K, 10K, 100K, UNLIMITED
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_health_check_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_integration_phone_id UNIQUE (phone_number_id)
);

CREATE INDEX idx_integrations_business ON messaging_integrations(business_id);
CREATE INDEX idx_integrations_waba_id ON messaging_integrations(waba_id);
CREATE INDEX idx_integrations_status ON messaging_integrations(status);

-- ============================================================================
-- 4B. WHATSAPP_CONNECTIONS TABLE (Dual Connection: Meta Cloud API vs Sharing Link)
-- Tracks persistent WhatsApp device connections, authentication methods,
-- and encrypted access tokens with zero frontend credential leakage.
-- ============================================================================
CREATE TABLE whatsapp_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    connection_type VARCHAR(50) NOT NULL DEFAULT 'meta_cloud_api', -- 'meta_cloud_api' | 'whatsapp_sharing_link'
    business_name VARCHAR(255) NULL,
    phone_number VARCHAR(50) NULL,
    whatsapp_business_account_id VARCHAR(100) NULL, -- Meta WABA ID
    meta_business_id VARCHAR(100) NULL,
    connection_status VARCHAR(50) NOT NULL DEFAULT 'onboarding_pending', -- 'connected' | 'whatsapp_sharing_setup_completed' | 'disconnected' | 'pending_verification'
    encrypted_access_token BYTEA NULL,
    connected_at TIMESTAMPTZ NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_wa_conn_user ON whatsapp_connections(user_id);
CREATE INDEX idx_wa_conn_status ON whatsapp_connections(connection_status);

-- ============================================================================
-- 5. CONTACTS TABLE
-- End-user customers communicating with the business via WhatsApp.
-- Tracks WhatsApp messaging consent, opt-in source, and identity.
-- ============================================================================
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    whatsapp_id VARCHAR(50) NOT NULL, -- E.164 without '+' or Meta WA ID (e.g. 919876543210)
    phone_number VARCHAR(30) NOT NULL, -- Formatted international phone
    first_name VARCHAR(100) NULL,
    last_name VARCHAR(100) NULL,
    profile_name VARCHAR(150) NULL, -- WhatsApp profile name sent in webhook
    email VARCHAR(255) NULL,
    consent_status consent_status NOT NULL DEFAULT 'pending_consent',
    consent_source VARCHAR(100) NULL, -- 'inbound_message', 'website_widget', 'qr_code', 'manual_optin'
    consent_granted_at TIMESTAMPTZ NULL,
    opt_out_at TIMESTAMPTZ NULL,
    custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb, -- e.g. target_course, preferred_time, budget
    tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_business_contact UNIQUE (business_id, whatsapp_id)
);

CREATE INDEX idx_contacts_business_wa ON contacts(business_id, whatsapp_id);
CREATE INDEX idx_contacts_phone ON contacts(business_id, phone_number);
CREATE INDEX idx_contacts_consent ON contacts(business_id, consent_status);
CREATE INDEX idx_contacts_tags ON contacts USING GIN (tags);

-- ============================================================================
-- 6. CONVERSATIONS TABLE
-- Represents a WhatsApp conversation session between a contact and a business.
-- Crucial for tracking the Meta 24-hour customer service window (`session_expires_at`).
-- ============================================================================
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    integration_id UUID NOT NULL REFERENCES messaging_integrations(id) ON DELETE RESTRICT,
    status conversation_status NOT NULL DEFAULT 'active',
    priority conversation_priority NOT NULL DEFAULT 'medium',
    assigned_member_id UUID NULL REFERENCES business_members(id) ON DELETE SET NULL,
    ai_handling_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ai_escalated_to_human BOOLEAN NOT NULL DEFAULT FALSE,
    escalation_reason TEXT NULL,
    unread_count INT NOT NULL DEFAULT 0,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_message_preview TEXT NULL,
    last_message_direction message_direction NOT NULL DEFAULT 'inbound',
    -- Meta 24-Hour Messaging Window:
    -- Free-form messaging is ONLY permitted while CURRENT_TIMESTAMP < session_expires_at.
    -- After expiration, only pre-approved Meta Business Templates may be sent.
    session_expires_at TIMESTAMPTZ NULL,
    resolved_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_conversations_business_status ON conversations(business_id, status);
CREATE INDEX idx_conversations_contact ON conversations(contact_id);
CREATE INDEX idx_conversations_assigned ON conversations(assigned_member_id);
CREATE INDEX idx_conversations_last_message ON conversations(business_id, last_message_at DESC);
CREATE INDEX idx_conversations_session_window ON conversations(session_expires_at);

-- ============================================================================
-- 7. MESSAGES TABLE
-- Individual messages exchanged within a conversation.
-- Stores Meta message IDs (wamid), delivery status lifecycle, and AI flags.
-- ============================================================================
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    wamid VARCHAR(255) NULL, -- Official WhatsApp Message ID from Meta (e.g. wamid.HBgL...)
    direction message_direction NOT NULL,
    message_type message_type NOT NULL DEFAULT 'text',
    body TEXT NULL,
    media_url TEXT NULL,
    media_mime_type VARCHAR(100) NULL,
    media_caption TEXT NULL,
    template_name VARCHAR(100) NULL,
    template_language VARCHAR(10) NULL,
    interactive_payload JSONB NULL,
    delivery_status message_delivery_status NOT NULL DEFAULT 'queued',
    error_code VARCHAR(50) NULL,
    error_message TEXT NULL,
    -- AI generation metadata:
    is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
    ai_confidence_score NUMERIC(3, 2) NULL,
    ai_model_version VARCHAR(50) NULL,
    ai_reviewed_by_member_id UUID NULL REFERENCES business_members(id) ON DELETE SET NULL,
    raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb, -- Webhook payload for audit/debugging
    sent_at TIMESTAMPTZ NULL,
    delivered_at TIMESTAMPTZ NULL,
    read_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_message_wamid UNIQUE (wamid)
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at ASC);
CREATE INDEX idx_messages_business_created ON messages(business_id, created_at DESC);
CREATE INDEX idx_messages_status ON messages(delivery_status);
CREATE INDEX idx_messages_ai_generated ON messages(business_id, is_ai_generated);

-- ============================================================================
-- 8. LEADS TABLE
-- Sales pipeline lead tracking generated from WhatsApp enquiries.
-- Keeps track of prospect stage, interested offering, potential value, and notes.
-- ============================================================================
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    conversation_id UUID NULL REFERENCES conversations(id) ON DELETE SET NULL,
    status lead_status NOT NULL DEFAULT 'new',
    interest_category VARCHAR(100) NOT NULL, -- e.g. "NEET Crash Course 2026", "Balayage Hair Colour", "Ceramic Dinner Set"
    lead_source VARCHAR(100) NOT NULL DEFAULT 'whatsapp_inbound', -- whatsapp_inbound, qr_code, instagram_ad, referral
    score INT NOT NULL DEFAULT 50, -- 1-100 automated intent qualification score
    estimated_value NUMERIC(12, 2) NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    assigned_member_id UUID NULL REFERENCES business_members(id) ON DELETE SET NULL,
    next_follow_up_at TIMESTAMPTZ NULL,
    converted_at TIMESTAMPTZ NULL,
    lost_reason TEXT NULL,
    notes TEXT NULL,
    tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_leads_business_status ON leads(business_id, status);
CREATE INDEX idx_leads_contact ON leads(contact_id);
CREATE INDEX idx_leads_assigned ON leads(assigned_member_id);
CREATE INDEX idx_leads_next_followup ON leads(business_id, next_follow_up_at);
CREATE INDEX idx_leads_tags ON leads USING GIN (tags);

-- ============================================================================
-- 9. KNOWLEDGE_BASE_ITEMS TABLE
-- Business-approved knowledge base: courses, fees, timings, services, policies.
-- Used by the AI Enquiry Assistant for grounded, zero-hallucination answers.
-- ============================================================================
CREATE TABLE knowledge_base_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    category kb_category NOT NULL DEFAULT 'faq',
    title VARCHAR(255) NOT NULL, -- e.g. "NEET Weekend Batch Schedule and Fees"
    topic_keywords TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], -- Synonyms, key phrases
    content TEXT NOT NULL, -- Approved factual description, price, timing, rules
    suggested_reply TEXT NULL, -- Optional pre-approved WhatsApp message template
    -- Vector embedding representation placeholder for pgvector / semantic retrieval:
    embedding_model VARCHAR(50) NULL,
    -- embedding vector(1536) NULL, -- Uncomment if pgvector is enabled
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    priority INT NOT NULL DEFAULT 0,
    created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_kb_business_category ON knowledge_base_items(business_id, category);
CREATE INDEX idx_kb_active ON knowledge_base_items(business_id, is_active);
CREATE INDEX idx_kb_keywords ON knowledge_base_items USING GIN (topic_keywords);

-- ============================================================================
-- 10. AUTOMATION_RULES TABLE
-- User-defined automation rules: triggers, conditions, and actions.
-- ============================================================================
CREATE TABLE automation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    trigger_type automation_trigger_type NOT NULL,
    conditions JSONB NOT NULL DEFAULT '[]'::jsonb, -- Filter criteria (e.g. keywords, time, lead status)
    action_type VARCHAR(100) NOT NULL, -- 'send_ai_reply', 'send_template', 'assign_agent', 'update_lead_status', 'notify_slack'
    action_config JSONB NOT NULL DEFAULT '{}'::jsonb, -- Action parameters (template ID, delay, tag)
    delay_minutes INT NOT NULL DEFAULT 0, -- Delay before executing follow-up
    respect_messaging_window BOOLEAN NOT NULL DEFAULT TRUE, -- Guarantees compliance with Meta 24h rule
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    execution_count INT NOT NULL DEFAULT 0,
    created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_automation_rules_business ON automation_rules(business_id, trigger_type);
CREATE INDEX idx_automation_rules_active ON automation_rules(business_id, is_active);

-- ============================================================================
-- 11. AUTOMATION_EXECUTIONS TABLE
-- Telemetry and audit records of automated workflow triggers and outcomes.
-- ============================================================================
CREATE TABLE automation_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    rule_id UUID NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
    conversation_id UUID NULL REFERENCES conversations(id) ON DELETE CASCADE,
    contact_id UUID NULL REFERENCES contacts(id) ON DELETE CASCADE,
    trigger_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status execution_status NOT NULL DEFAULT 'pending',
    result_summary TEXT NULL,
    error_message TEXT NULL,
    scheduled_for TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    executed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_auto_exec_rule ON automation_executions(rule_id, status);
CREATE INDEX idx_auto_exec_business ON automation_executions(business_id, created_at DESC);
CREATE INDEX idx_auto_exec_scheduled ON automation_executions(scheduled_for, status)
    WHERE status = 'pending';

-- ============================================================================
-- 12. AUDIT_LOGS TABLE
-- Immutable security log tracking all critical administrative and data operations.
-- ============================================================================
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NULL REFERENCES businesses(id) ON DELETE CASCADE,
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL, -- 'member_invited', 'integration_connected', 'export_leads', 'kb_updated'
    resource_type VARCHAR(100) NOT NULL, -- 'business', 'integration', 'lead', 'rule'
    resource_id VARCHAR(100) NULL,
    ip_address INET NULL,
    user_agent TEXT NULL,
    changes JSONB NULL, -- Diff of before and after values (excluding sensitive keys)
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_business ON audit_logs(business_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action, created_at DESC);

-- ============================================================================
-- AUTOMATIC TIMESTAMP TRIGGERS
-- Keeps `updated_at` timestamps accurate on all tables automatically.
-- ============================================================================
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp_users
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_businesses
    BEFORE UPDATE ON businesses
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_business_members
    BEFORE UPDATE ON business_members
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_messaging_integrations
    BEFORE UPDATE ON messaging_integrations
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_contacts
    BEFORE UPDATE ON contacts
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_conversations
    BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_messages
    BEFORE UPDATE ON messages
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_leads
    BEFORE UPDATE ON leads
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_knowledge_base_items
    BEFORE UPDATE ON knowledge_base_items
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_automation_rules
    BEFORE UPDATE ON automation_rules
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES TEMPLATE
-- Demonstrates multi-tenant isolation at the database layer.
-- ============================================================================
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_base_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;

-- Sample policy: Application connections set `app.current_business_id` session variable
-- CREATE POLICY tenant_isolation_contacts ON contacts
--     FOR ALL
--     USING (business_id = NULLIF(current_setting('app.current_business_id', true), '')::UUID);
-- ============================================================================
