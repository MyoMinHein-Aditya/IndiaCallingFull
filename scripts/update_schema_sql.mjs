import fs from 'fs';

let content = fs.readFileSync('src/lib/db/schema.sql', 'utf8');

const targetCampaign = '    success_count INT NOT NULL DEFAULT 0,\r\n    config JSONB DEFAULT \'{}\'::jsonb,';
const replaceCampaign = `    success_count INT NOT NULL DEFAULT 0,
    calling_days JSONB DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"]'::jsonb,
    daily_start_time VARCHAR(10) DEFAULT '09:00',
    daily_end_time VARCHAR(10) DEFAULT '21:00',
    max_attempts_per_lead INT NOT NULL DEFAULT 2,
    retry_delay_minutes INT NOT NULL DEFAULT 60,
    retry_on_unanswered BOOLEAN NOT NULL DEFAULT TRUE,
    retry_on_busy BOOLEAN NOT NULL DEFAULT TRUE,
    retry_on_failed BOOLEAN NOT NULL DEFAULT FALSE,
    config JSONB DEFAULT '{}'::jsonb,`.replace(/\n/g, '\r\n');

if (content.includes(targetCampaign) && !content.includes('calling_days JSONB')) {
  content = content.replace(targetCampaign, replaceCampaign);
}

const targetLead = '    notes TEXT,\r\n    dynamic_variables JSONB DEFAULT \'{}\'::jsonb,';
const replaceLead = `    notes TEXT,
    call_attempts INT NOT NULL DEFAULT 0,
    last_dispatched_at TIMESTAMPTZ,
    dynamic_variables JSONB DEFAULT '{}'::jsonb,`.replace(/\n/g, '\r\n');

if (content.includes(targetLead) && !content.includes('call_attempts INT')) {
  content = content.replace(targetLead, replaceLead);
}

fs.writeFileSync('src/lib/db/schema.sql', content, 'utf8');
console.log('Successfully updated schema.sql with Phase 5 campaign columns');
