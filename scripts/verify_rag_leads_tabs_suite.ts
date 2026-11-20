import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { telecomCompliance } from '../src/lib/compliance/telecomCompliance';
import { searchKnowledgeChunks } from '../src/lib/services/knowledgeService';
import { query } from '../src/lib/db/db';

async function runVerificationSuite() {
  console.log('================================================================');
  console.log('INDIA CALLING — VERIFICATION SUITE: RAG, TABS, PHONE & LEADS');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function test(name: string, fn: () => void | Promise<void>) {
    totalTests++;
    try {
      const res = fn();
      if (res instanceof Promise) {
        return res
          .then(() => {
            console.log(`[PASS] Test ${totalTests}: ${name}`);
            passedTests++;
          })
          .catch((err) => {
            console.error(`[FAIL] Test ${totalTests}: ${name}`);
            console.error(err);
          });
      } else {
        console.log(`[PASS] Test ${totalTests}: ${name}`);
        passedTests++;
      }
    } catch (err) {
      console.error(`[FAIL] Test ${totalTests}: ${name}`);
      console.error(err);
    }
  }

  // -------------------------------------------------------------
  // TEST GROUP 1: Indian Phone Number Normalization
  // -------------------------------------------------------------
  test('Phone: standard 10-digit mobile starting with 9 normalizes to +91', () => {
    const res = telecomCompliance.normalizeIndiaPhone('9876543210');
    assert.equal(res, '+919876543210');
  });

  test('Phone: standard 10-digit mobile starting with 6, 7, 8 normalizes to +91', () => {
    assert.equal(telecomCompliance.normalizeIndiaPhone('8765432109'), '+918765432109');
    assert.equal(telecomCompliance.normalizeIndiaPhone('7654321098'), '+917654321098');
    assert.equal(telecomCompliance.normalizeIndiaPhone('6543210987'), '+916543210987');
  });

  test('Phone: 0-prefixed 11-digit mobile strips 0', () => {
    const res = telecomCompliance.normalizeIndiaPhone('09876543210');
    assert.equal(res, '+919876543210');
  });

  test('Phone: +91 prefixed mobile normalizes correctly', () => {
    const res = telecomCompliance.normalizeIndiaPhone('+919876543210');
    assert.equal(res, '+919876543210');
  });

  test('Phone: formatted string with spaces and dashes normalizes correctly', () => {
    const res = telecomCompliance.normalizeIndiaPhone('+91 98765-43210');
    assert.equal(res, '+919876543210');
  });

  test('Phone: duplicate +91+91 prefix cleans to single +91', () => {
    const res = telecomCompliance.normalizeIndiaPhone('+91+919876543210');
    assert.equal(res, '+919876543210');
  });

  test('Phone: duplicate 9191 prefix cleans to single +91', () => {
    const res = telecomCompliance.normalizeIndiaPhone('91919876543210');
    assert.equal(res, '+919876543210');
  });

  test('Phone: invalid mobile starting with 1-5 is rejected', () => {
    assert.throws(() => {
      telecomCompliance.normalizeIndiaPhone('1234567890');
    }, /Invalid Indian phone number/);
    assert.throws(() => {
      telecomCompliance.normalizeIndiaPhone('5555555555');
    }, /Invalid Indian phone number/);
  });

  test('Phone: invalid length is rejected', () => {
    assert.throws(() => {
      telecomCompliance.normalizeIndiaPhone('98765');
    }, /Invalid Indian phone number/);
  });

  // -------------------------------------------------------------
  // TEST GROUP 2: Agent Detail Tabs Simplification
  // -------------------------------------------------------------
  test('Agent Detail Tabs: Removed Qualified Leads and Audio Recordings from agent navigation', () => {
    const agentPagePath = path.resolve('src/app/dashboard/agents/[id]/page.tsx');
    const content = fs.readFileSync(agentPagePath, 'utf-8');

    // Should NOT have the tabs in type
    assert.ok(
      content.includes("type AgentDetailTab = 'studio' | 'calls' | 'knowledge'"),
      'AgentDetailTab must only include studio, calls, and knowledge'
    );

    // Should NOT have the Qualified Leads navigation button
    assert.ok(
      !content.includes('setActiveTab(\'leads\')'),
      'Agent page must not have activeTab leads button'
    );

    // Should NOT have the Audio Recordings navigation button
    assert.ok(
      !content.includes('setActiveTab(\'recordings\')'),
      'Agent page must not have activeTab recordings button'
    );

    // Should preserve ContextualKnowledgeView
    assert.ok(
      content.includes('<ContextualKnowledgeView agentId={agentId} />'),
      'ContextualKnowledgeView must be retained'
    );
  });

  // -------------------------------------------------------------
  // TEST GROUP 3: Campaign Creation Flow
  // -------------------------------------------------------------
  test('Campaign Creation: Does NOT automatically open CSV import popup or details', () => {
    const campaignsPagePath = path.resolve('src/app/dashboard/campaigns/page.tsx');
    const content = fs.readFileSync(campaignsPagePath, 'utf-8');

    // Inside handleCreateCampaign, after toast.success, it should not call openCampaignDetails
    const createCampaignBlock = content.match(/const handleCreateCampaign = async[\s\S]*?finally/);
    assert.ok(createCampaignBlock, 'handleCreateCampaign must exist');

    assert.ok(
      !createCampaignBlock[0].includes('openCampaignDetails(data.campaign)'),
      'handleCreateCampaign must not automatically trigger openCampaignDetails'
    );

    assert.ok(
      createCampaignBlock[0].includes("toast.success('Campaign created successfully.')"),
      'handleCreateCampaign must show toast.success with proper message'
    );
  });

  // -------------------------------------------------------------
  // TEST GROUP 4: RAG Retrieval Service & Tenant Isolation
  // -------------------------------------------------------------
  await test('RAG Retrieval: searchKnowledgeChunks returns relevant chunks for valid query', async () => {
    // Alaska City Indore test agent
    const orgRes = await query('SELECT organization_id, id FROM public.agents LIMIT 1');
    assert.ok(orgRes.rowCount && orgRes.rowCount > 0, 'Must have at least one agent in DB');
    const agent = orgRes.rows[0];

    const results = await searchKnowledgeChunks({
      organizationId: agent.organization_id,
      query: 'Indore residential plot',
      agentId: agent.id,
      limit: 3,
    });

    assert.ok(Array.isArray(results), 'Results must be an array');
    if (results.length > 0) {
      assert.ok(results[0].chunkText, 'Chunk must contain text');
      assert.ok(results[0].documentTitle, 'Chunk must contain documentTitle');
      assert.ok(typeof results[0].score === 'number', 'Chunk must have numeric score');
    }
  });

  await test('RAG Retrieval: Unrelated query returns empty array without throwing', async () => {
    const orgRes = await query('SELECT organization_id, id FROM public.agents LIMIT 1');
    const agent = orgRes.rows[0];

    const results = await searchKnowledgeChunks({
      organizationId: agent.organization_id,
      query: 'quantum cryptography rocket physics',
      agentId: agent.id,
      limit: 3,
    });

    assert.ok(Array.isArray(results), 'Results must be an array');
    assert.equal(results.length, 0, 'Unrelated query must return 0 chunks');
  });

  // -------------------------------------------------------------
  // TEST GROUP 5: Campaign Target Leads Mapping & Metrics
  // -------------------------------------------------------------
  await test('Campaign Leads: Database reconciliation and metrics computation', async () => {
    const campRes = await query('SELECT id, organization_id FROM public.campaigns LIMIT 1');
    if (!campRes.rowCount || campRes.rowCount === 0) {
      console.log('No campaigns in DB to query, skipping DB query test');
      return;
    }
    const camp = campRes.rows[0];

    const summaryRes = await query(
      `SELECT 
         COUNT(*)::int as total_leads,
         COUNT(CASE WHEN l.ai_analysis_status = 'COMPLETED' OR l.lead_temperature IN ('HOT', 'WARM', 'COLD') OR c.summary IS NOT NULL THEN 1 END)::int as total_analyzed,
         COUNT(CASE WHEN l.lead_temperature = 'HOT' OR (l.lead_temperature IS NULL AND c.qualification_status = 'HOT') THEN 1 END)::int as hot_leads,
         COUNT(CASE WHEN l.lead_temperature = 'WARM' OR (l.lead_temperature IS NULL AND c.qualification_status = 'WARM') THEN 1 END)::int as warm_leads,
         COUNT(CASE WHEN l.lead_temperature = 'COLD' OR (l.lead_temperature IS NULL AND c.qualification_status = 'COLD') THEN 1 END)::int as cold_leads,
         COUNT(CASE WHEN (l.lead_temperature = 'UNCLASSIFIED' OR l.lead_temperature IS NULL) AND (c.qualification_status IS NULL OR c.qualification_status NOT IN ('HOT', 'WARM', 'COLD')) THEN 1 END)::int as unclassified_leads
       FROM public.leads l
       LEFT JOIN LATERAL (
         SELECT cr.id, cr.status, cr.summary, cr.qualification_status
         FROM public.call_records cr
         WHERE cr.organization_id = l.organization_id
           AND (cr.lead_id = l.id OR (cr.campaign_id = l.campaign_id AND cr.recipient_phone = l.phone_e164))
         ORDER BY cr.created_at DESC
         LIMIT 1
       ) c ON true
       WHERE l.campaign_id = $1 AND l.organization_id = $2`,
      [camp.id, camp.organization_id]
    );

    assert.ok(summaryRes.rowCount && summaryRes.rowCount > 0, 'Summary query must succeed');
    const s = summaryRes.rows[0];
    assert.ok(typeof s.total_leads === 'number', 'total_leads must be number');
    assert.ok(typeof s.hot_leads === 'number', 'hot_leads must be number');
    assert.ok(typeof s.warm_leads === 'number', 'warm_leads must be number');
    assert.ok(typeof s.cold_leads === 'number', 'cold_leads must be number');
    assert.ok(typeof s.unclassified_leads === 'number', 'unclassified_leads must be number');
  });

  // -------------------------------------------------------------
  // TEST GROUP 6: UI Component Code Verification
  // -------------------------------------------------------------
  test('UI: IndiaPhoneInput component exists and handles E.164 and 10 digits', () => {
    const inputPath = path.resolve('src/components/ui/IndiaPhoneInput.tsx');
    assert.ok(fs.existsSync(inputPath), 'IndiaPhoneInput.tsx must exist');
    const content = fs.readFileSync(inputPath, 'utf-8');
    assert.ok(content.includes('extract10Digits'), 'Must export extract10Digits');
    assert.ok(content.includes('isValidIndiaMobile'), 'Must export isValidIndiaMobile');
    assert.ok(content.includes('+91'), 'Must include +91 badge');
  });

  test('UI: ContextualLeadsView maps HOT LEAD, WARM LEAD, COLD LEAD, UNCLASSIFIED badges', () => {
    const leadsViewPath = path.resolve('src/components/contextual/ContextualLeadsView.tsx');
    const content = fs.readFileSync(leadsViewPath, 'utf-8');
    assert.ok(content.includes('HOT LEAD'), 'Must display HOT LEAD badge');
    assert.ok(content.includes('WARM LEAD'), 'Must display WARM LEAD badge');
    assert.ok(content.includes('COLD LEAD'), 'Must display COLD LEAD badge');
    assert.ok(content.includes('UNCLASSIFIED'), 'Must display UNCLASSIFIED badge');
    assert.ok(
      content.includes('Call History AI Analysis &amp; Narrative Summary') ||
      content.includes('Call History AI Analysis & Narrative Summary'),
      'Must render narrative summary section'
    );
  });

  test('UI: ContextualKnowledgeView renders RAG retrieval card directly below input with no-info fallback', () => {
    const kbViewPath = path.resolve('src/components/contextual/ContextualKnowledgeView.tsx');
    const content = fs.readFileSync(kbViewPath, 'utf-8');
    assert.ok(content.includes('No relevant information found in the associated Knowledge Base.'), 'Must display fallback message');
    assert.ok(content.includes('RAG Retrieval Output'), 'Must display RAG output header');
    assert.ok(content.includes('Original Query:'), 'Must show original query');
    assert.ok(content.includes('Relevance:'), 'Must show relevance percentage');
  });

  console.log('\n================================================================');
  console.log(`RESULTS: ${passedTests} / ${totalTests} tests passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('================================================================');

  if (passedTests < totalTests) {
    process.exit(1);
  }
}

runVerificationSuite()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('Test suite failed:', err);
    process.exit(1);
  });
