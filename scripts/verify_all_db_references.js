const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
const dbUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000,
});

async function main() {
  try {
    const res = await pool.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public';
    `);

    const dbColsByTable = {};
    for (const r of res.rows) {
      if (!dbColsByTable[r.table_name]) dbColsByTable[r.table_name] = new Set();
      dbColsByTable[r.table_name].add(r.column_name);
    }

    // Required columns according to schema.sql and services:
    const checks = {
      agents: [
        'id', 'organization_id', 'parent_agent_id', 'is_subagent', 'agent_role',
        'bolna_agent_id', 'name', 'description', 'objective', 'agent_type', 'agent_mode',
        'is_active', 'sync_status', 'canonical_config', 'prompt_canvas', 'raw_prompt',
        'inbound_welcome_message', 'outbound_welcome_message', 'hangup_message',
        'transfer_prompt', 'transfer_number', 'prompt_version', 'temperature',
        'azure_deployment', 'pronunciation_dict', 'calendar_settings', 'extraction_schema',
        'primary_language', 'supported_languages', 'voice_provider', 'voice_id',
        'voice_gender', 'llm_provider', 'llm_model', 'last_synced_at', 'sync_error',
        'transfer_enabled', 'transfer_destination_type', 'transfer_destination',
        'transfer_pre_tool_message', 'transfer_sync_status', 'project_id',
      ],
      call_records: [
        'id', 'organization_id', 'campaign_id', 'agent_id', 'lead_id', 'bolna_execution_id',
        'direction', 'call_type', 'status', 'recipient_phone', 'caller_phone', 'start_time',
        'end_time', 'duration_seconds', 'billable_seconds', 'billable_amount_inr', 'provider_cost',
        'recording_url', 'transcript_text', 'transcript_json', 'summary', 'extraction_data',
        'qualification_status', 'evidence_citations', 'provider_metadata', 'sync_status',
        'transfer_status', 'transfer_destination', 'sentiment', 'intent', 'termination_reason',
        'billing_status', 'invoice_id', 'project_id',
      ],
      leads: [
        'id', 'organization_id', 'campaign_id', 'full_name', 'phone_e164', 'email', 'status',
        'qualification_status', 'consent_status', 'consent_recorded_at', 'consent_source',
        'source', 'notes', 'custom_message', 'call_attempts', 'last_dispatched_at',
        'dynamic_variables', 'metadata', 'company', 'location', 'assigned_sales_rep',
        'ai_analysis', 'lead_temperature', 'ai_confidence', 'recommended_next_action',
        'follow_up_required', 'follow_up_status', 'last_analyzed_call_id', 'ai_analysis_status',
      ],
      campaigns: [
        'id', 'organization_id', 'agent_id', 'name', 'status', 'schedule_type', 'start_time',
        'end_time', 'concurrency_limit', 'retry_limit', 'total_leads', 'completed_leads',
        'success_count', 'calling_days', 'daily_start_time', 'daily_end_time',
        'max_attempts_per_lead', 'retry_delay_minutes', 'retry_on_unanswered',
        'retry_on_busy', 'retry_on_failed', 'config', 'project_id',
      ],
      organizations: [
        'id', 'name', 'legal_name', 'slug', 'industry', 'business_category', 'display_name',
        'description', 'contact_email', 'contact_phone', 'website', 'address', 'logo_url',
        'telephony_rate_per_min', 'balance_inr', 'reserved_balance_inr', 'is_active',
        'business_profile', 'phone_config',
      ],
      users: [
        'id', 'email', 'password_hash', 'full_name', 'phone', 'is_active',
      ],
    };

    console.log('=== Missing Columns Audit ===');
    const missing = {};
    for (const [table, cols] of Object.entries(checks)) {
      const existing = dbColsByTable[table] || new Set();
      const missingInTable = cols.filter(c => !existing.has(c));
      if (missingInTable.length > 0) {
        missing[table] = missingInTable;
        console.log(`Table "${table}" missing columns:`, missingInTable);
      } else {
        console.log(`Table "${table}": OK (all ${cols.length} columns exist)`);
      }
    }

    // Check additional tables:
    const requiredTables = [
      'projects',
      'demo_invoices',
      'demo_payments',
      'transcript_lead_analyses',
      'lead_temperature_audits',
    ];
    console.log('\n=== Required Additional Tables ===');
    for (const t of requiredTables) {
      console.log(`Table "${t}" exists?`, Boolean(dbColsByTable[t]));
    }

  } catch (err) {
    console.error('Audit error:', err.message);
  } finally {
    await pool.end();
  }
}

main();
