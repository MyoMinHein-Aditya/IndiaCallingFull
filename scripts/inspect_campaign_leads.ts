import * as fs from 'fs';
import * as path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z0-9_]+)=(.*)$/);
    if (match) {
      const key = match[1];
      let val = match[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      process.env[key] = val;
    }
  }
}

import { pool } from '../src/lib/db/db';

async function main() {
  const t = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND (table_name LIKE '%lead%' OR table_name LIKE '%contact%' OR table_name LIKE '%campaign%')"
  );
  console.log('Tables:', t.rows.map(x => x.table_name));

  for (const table of ['campaigns', 'leads', 'campaign_contacts', 'contacts']) {
    const cols = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
      [table]
    );
    if (cols.rows.length > 0) {
      console.log(`\n${table} columns:\n`, cols.rows.map(x => `  ${x.column_name}: ${x.data_type}`).join('\n'));
    }
  }

  // Check sample rows from campaigns and call_records
  const camps = await pool.query("SELECT id, name, organization_id, total_leads FROM public.campaigns LIMIT 5");
  console.log('\nCampaigns sample:\n', camps.rows);

  const callsWithCamp = await pool.query(
    "SELECT id, recipient_phone, campaign_id, organization_id, qualification_status, summary FROM public.call_records WHERE campaign_id IS NOT NULL LIMIT 5"
  );
  console.log('\nCall records with campaign_id:\n', callsWithCamp.rows);

  const leadsSample = await pool.query("SELECT id, full_name, phone_e164, campaign_id, lead_temperature FROM public.leads LIMIT 5");
  console.log('\nLeads sample:\n', leadsSample.rows);

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
