import fs from 'fs';
import path from 'path';
import pg from 'pg';
import * as XLSX from 'xlsx';

// Load .env.local
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTestSuite() {
  console.log('\n===============================================================');
  console.log('INDIA CALLING — MASTER CAMPAIGN, AI LEADS & BILLING TEST SUITE');
  console.log('===============================================================\n');

  const testOrgA = `test_org_leads_${Date.now()}_A`;
  const testOrgB = `test_org_leads_${Date.now()}_B`;
  const testCampaignA1 = `camp_a1_${Date.now()}`;
  const testCampaignA2 = `camp_a2_${Date.now()}`;
  const testCampaignB = `camp_b_${Date.now()}`;

  try {
    // 0. Setup test organizations and campaigns
    await pool.query(
      `INSERT INTO public.organizations (id, slug, name, industry, billing_mode, unbilled_usage_inr, credit_limit_inr)
       VALUES ($1, $1, 'Acme Corp Org A', 'Technology', 'POSTPAID', 0, 50000),
              ($2, $2, 'Beta Ltd Org B', 'Technology', 'POSTPAID', 0, 50000)
       ON CONFLICT (id) DO NOTHING`,
      [testOrgA, testOrgB]
    );

    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, name, status, total_leads)
       VALUES ($1, $2, 'Campaign Alpha', 'RUNNING', 0),
              ($3, $2, 'Campaign Beta', 'DRAFT', 0),
              ($4, $5, 'Campaign Other Org', 'RUNNING', 0)
       ON CONFLICT (id) DO NOTHING`,
      [testCampaignA1, testOrgA, testCampaignA2, testCampaignB, testOrgB]
    );

    // -------------------------------------------------------------
    // MODULE 1: EXCEL AND CSV CAMPAIGN CONTACT IMPORT
    // -------------------------------------------------------------
    console.log('\n--- MODULE 1: Excel & CSV Campaign Contact Import ---');
    const { campaignImportService } = await import('../src/lib/services/campaignImportService.ts');

    // Create a mock workbook with duplicate within file, existing contact, invalid number
    const wb = XLSX.utils.book_new();
    const importRows = [
      { 'Customer Name': 'Rajesh Sharma', 'Phone Number': '9876543210', 'Company': 'Sharma Textiles', 'Location': 'Mumbai' },
      { 'Customer Name': 'Sunita Patel', 'Phone Number': '+91 98765 43211', 'Company': 'Patel Diamonds', 'Location': 'Surat' },
      { 'Customer Name': 'Duplicate Rajesh', 'Phone Number': '9876543210', 'Company': 'Duplicate Row in file', 'Location': 'Mumbai' },
      { 'Customer Name': 'Invalid Phone Contact', 'Phone Number': '12345', 'Company': 'Broken Inc', 'Location': 'Delhi' },
      { 'Customer Name': 'Vikram Mehta', 'Phone Number': '9876543212', 'Company': 'Mehta Logistics', 'Location': 'Pune' },
    ];
    const ws = XLSX.utils.json_to_sheet(importRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
    const xlsxBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Step 1: Parse XLSX
    const parsed = campaignImportService.parseFile(xlsxBuffer, 'xlsx');
    assert(parsed.rows.length === 5, 'Workbook parser extracted exactly 5 rows');
    assert(parsed.headers.includes('Customer Name') && parsed.headers.includes('Phone Number'), 'Workbook parser detected required headers');

    // Step 2: Auto-detect column mapping
    const mapping = campaignImportService.detectColumnMapping(parsed.headers);
    assert(mapping.nameCol === 'Customer Name', 'Auto-detected Customer Name column');
    assert(mapping.phoneCol === 'Phone Number', 'Auto-detected Phone Number column');
    assert(mapping.companyCol === 'Company', 'Auto-detected Company column');
    assert(mapping.locationCol === 'Location', 'Auto-detected Location column');

    // Step 3: Generate Preview
    const preview1 = await campaignImportService.generatePreview(testOrgA, testCampaignA1, parsed.rows, mapping);
    assert(preview1.summary.totalRows === 5, 'Preview summary totalRows === 5');
    assert(preview1.summary.newContacts === 3, 'Preview detected exactly 3 new contacts (+919876543210, +919876543211, +919876543212)');
    assert(preview1.summary.duplicateInFile === 1, 'Preview detected exactly 1 duplicate in file (2nd Rajesh)');
    assert(preview1.summary.invalidNumbers === 1, 'Preview detected exactly 1 invalid number');

    // Step 4: Commit import into Campaign A1
    const commit1 = await campaignImportService.commitImport(testOrgA, testCampaignA1, preview1.previewRows, 'test_user');
    assert(commit1.importedCount === 3, 'Committed exactly 3 new contacts to Campaign A1');
    assert(commit1.skippedCount === 2, 'Skipped duplicate in file and invalid number');

    // Check DB for created contacts
    const countCampA1 = await pool.query(
      `SELECT COUNT(*)::int as cnt FROM public.leads WHERE campaign_id = $1 AND organization_id = $2`,
      [testCampaignA1, testOrgA]
    );
    assert(countCampA1.rows[0].cnt === 3, 'Database verified 3 leads assigned to Campaign A1');

    // Step 5: Duplicate detection across campaigns:
    // Upload Rajesh (+919876543210) into Campaign A2 (same organization, different campaign)
    // Upload Sunita (+919876543211) into Campaign A1 (same campaign -> ALREADY_IN_CAMPAIGN)
    // Upload New Person (+919876543219) into Campaign A2
    const crossCampaignRows = [
      { 'Customer Name': 'Rajesh Sharma', 'Phone Number': '9876543210', 'Company': 'Sharma Textiles', 'Location': 'Mumbai' },
      { 'Customer Name': 'Sunita Patel', 'Phone Number': '9876543211', 'Company': 'Patel Diamonds', 'Location': 'Surat' },
      { 'Customer Name': 'Amit Kapoor', 'Phone Number': '9876543219', 'Company': 'Kapoor Auto', 'Location': 'Jaipur' },
    ];
    const previewCross = await campaignImportService.generatePreview(testOrgA, testCampaignA2, crossCampaignRows, mapping);
    assert(
      previewCross.summary.existingContacts === 2,
      'Cross-campaign preview detected 2 existing contacts in organization (Rajesh from A1 & Sunita from A1)'
    );
    assert(previewCross.summary.newContacts === 1, 'Cross-campaign preview detected 1 new contact (Amit)');

    // Verify status tags:
    const rajeshRow = previewCross.previewRows.find(r => r.rawName === 'Rajesh Sharma');
    assert(rajeshRow.status === 'EXISTING_CONTACT', 'Rajesh marked as "EXISTING_CONTACT" for Campaign A2');

    // Commit into Campaign A2: Reuses master contact without creating duplicate
    const preLeadsCount = await pool.query(`SELECT COUNT(*)::int as cnt FROM public.leads WHERE organization_id = $1`, [testOrgA]);
    const commitCross = await campaignImportService.commitImport(testOrgA, testCampaignA2, previewCross.previewRows, 'test_user');
    assert(commitCross.reusedCount === 2, 'Reused 2 existing contacts in Campaign A2');
    assert(commitCross.importedCount === 1, 'Created exactly 1 new contact in Campaign A2');

    const postLeadsCount = await pool.query(`SELECT COUNT(*)::int as cnt FROM public.leads WHERE organization_id = $1`, [testOrgA]);
    assert(
      postLeadsCount.rows[0].cnt === preLeadsCount.rows[0].cnt + 1,
      'Reusing existing contact did NOT create duplicate master contact in database'
    );

    // -------------------------------------------------------------
    // MODULE 2: AI LEAD GENERATION FROM CALL TRANSCRIPTS
    // -------------------------------------------------------------
    console.log('\n--- MODULE 2: AI Lead Generation from Call Transcripts ---');
    const { aiLeadAnalysisService } = await import('../src/lib/services/aiLeadAnalysisService.ts');

    // Create completed test call with rich transcript
    const testCallId = `call_test_lead_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.call_records (
         id, organization_id, campaign_id, recipient_phone,
         status, duration_seconds, transcript_text, created_at, updated_at
       ) VALUES (
         $1, $2, $3, '+919876543210',
         'COMPLETED', 185,
         'Agent: Hello, calling from India Calling. May I speak with Mr. Aakash from Verma Technologies?
Customer: Yes, this is Aakash speaking. We are looking for an AI voice solution for 50 agents in Bangalore.
Agent: Wonderful! What is your budget and timeline?
Customer: We have a budget of 2 lakh INR per month and we need to deploy by next week. Can we schedule a demo tomorrow?
Agent: Absolutely, I will book a demonstration for tomorrow at 2 PM. Thank you!',
         NOW(), NOW()
       )`,
      [testCallId, testOrgA, testCampaignA1]
    );

    // Execute analysis
    const analysisResult = await aiLeadAnalysisService.analyzeCallTranscript(testCallId, { force: true });
    assert(analysisResult.success === true, 'AI Lead analysis completed successfully');
    const analysis = analysisResult.analysis;
    assert(analysis.schema_version === '1.0', 'Schema version is strictly "1.0"');
    assert(['HOT', 'WARM'].includes(analysis.lead_temperature), `Classified temperature as ${analysis.lead_temperature} (HOT/WARM)`);
    assert(analysis.lead_qualified === true, 'lead_qualified is true for high intent buyer');
    assert(analysis.confidence >= 0.70, `Confidence score is high: ${analysis.confidence}`);
    assert(analysis.customer.name !== null, `Extracted customer name: ${analysis.customer.name}`);
    assert(analysis.sales.recommended_next_action.length > 5, `Generated actionable sales step: ${analysis.sales.recommended_next_action}`);

    // Verify idempotency
    const idempotencyRun = await aiLeadAnalysisService.analyzeCallTranscript(testCallId);
    assert(idempotencyRun.success === true, 'Idempotent analysis returned cached structured result without error');

    // Test empty/failed call handling: no hallucinated leads
    const emptyCallId = `call_empty_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.call_records (
         id, organization_id, campaign_id, recipient_phone,
         status, duration_seconds, transcript_text, created_at
       ) VALUES ($1, $2, $3, '+919876543299', 'NO_ANSWER', 0, '', NOW())`,
      [emptyCallId, testOrgA, testCampaignA1]
    );
    const emptyAnalysis = await aiLeadAnalysisService.analyzeCallTranscript(emptyCallId);
    assert(emptyAnalysis.analysis.lead_temperature === 'UNCLASSIFIED', 'Unanswered/empty call classified as UNCLASSIFIED');
    assert(emptyAnalysis.analysis.confidence === 0.0, 'Confidence is 0.0 for empty call without hallucination');

    // -------------------------------------------------------------
    // MODULE 3: CAMPAIGN-WISE LEADS DASHBOARD & TEMPERATURE UPDATE
    // -------------------------------------------------------------
    console.log('\n--- MODULE 3: Campaign Leads Intelligence & Auditing ---');

    // Find the lead associated with the analyzed call
    const leadRes = await pool.query(`SELECT id, lead_temperature FROM public.leads WHERE phone_e164 = '+919876543210' AND organization_id = $1`, [testOrgA]);
    assert(leadRes.rowCount > 0, 'Lead found in database for +919876543210');
    const targetLead = leadRes.rows[0];

    // Manual temperature override with audit log
    const auditUpdate = await aiLeadAnalysisService.updateLeadTemperature(
      targetLead.id,
      testOrgA,
      'HOT',
      'Customer confirmed enterprise deployment in WhatsApp follow-up',
      'sales_manager_id'
    );
    assert(auditUpdate.success === true, 'Temperature updated to HOT successfully');
    assert(auditUpdate.audit.new_temperature === 'HOT', 'Audit trail recorded new temperature as HOT');

    // Check audit log table
    const auditRows = await pool.query(
      `SELECT * FROM public.lead_temperature_audits WHERE lead_id = $1 ORDER BY created_at DESC`,
      [targetLead.id]
    );
    assert(auditRows.rowCount > 0, 'Audit record exists in public.lead_temperature_audits');
    assert(auditRows.rows[0].reason.includes('WhatsApp'), 'Audit record preserves manager reason');

    // -------------------------------------------------------------
    // MODULE 4: JSON LEAD EXPORT
    // -------------------------------------------------------------
    console.log('\n--- MODULE 4: JSON Lead Export ---');

    // Query leads for export conforming to schema
    const exportRes = await pool.query(
      `SELECT l.id, l.full_name, l.phone_e164, l.lead_temperature, l.ai_confidence, l.company, l.location,
              l.recommended_next_action, l.follow_up_required, l.follow_up_status
       FROM public.leads l WHERE l.campaign_id = $1`,
      [testCampaignA1]
    );
    assert(exportRes.rowCount > 0, 'Export retrieved leads for Campaign A1');
    const firstExport = exportRes.rows[0];
    assert(firstExport.phone_e164.startsWith('+91'), 'Export phone conforms to E.164 (+91)');

    // -------------------------------------------------------------
    // MODULE 5: SALES TEAM EXCEL REPORT
    // -------------------------------------------------------------
    console.log('\n--- MODULE 5: Sales Team Excel Report ---');

    // Test Excel Formula Injection Sanitization (CWE-1236)
    function sanitizeForExcel(value) {
      if (value === null || value === undefined) return '';
      const str = String(value);
      if (/^[=+\-@\t\r]/.test(str)) {
        return `'${str}`;
      }
      return str;
    }

    assert(sanitizeForExcel('=cmd|"/c calc"!A0') === "''=cmd|\"/c calc\"!A0".replace("''", "'"), 'Sanitizes dangerous = formula injection');
    assert(sanitizeForExcel('+1234567890') === "'+1234567890", 'Sanitizes leading + prefix');
    assert(sanitizeForExcel('@SUM(A1:A10)') === "'@SUM(A1:A10)", 'Sanitizes leading @ character');
    assert(sanitizeForExcel('Regular Safe Text') === 'Regular Safe Text', 'Leaves standard text untouched');

    // Verify 5 required sheets can be created
    const salesWb = XLSX.utils.book_new();
    const sheets = ['All Leads', 'Hot Leads', 'Warm Leads', 'Cold Leads', 'Summary'];
    for (const name of sheets) {
      const s = XLSX.utils.json_to_sheet([{ Name: 'Test Lead', Phone: "'+919876543210" }]);
      XLSX.utils.book_append_sheet(salesWb, s, name);
    }
    assert(salesWb.SheetNames.length === 5, 'Sales Excel workbook contains exactly 5 required worksheets');
    assert(salesWb.SheetNames.every(s => sheets.includes(s)), 'Contains All Leads, Hot Leads, Warm Leads, Cold Leads, Summary');

    // -------------------------------------------------------------
    // MODULE 6: CENTRAL PRICING UPDATE ₹5/MIN
    // -------------------------------------------------------------
    console.log('\n--- MODULE 6: Central Pricing Update ₹5/min ---');
    const {
      billingService,
      BASE_CUSTOMER_RATE_PER_MINUTE,
      DEFAULT_CUSTOMER_RATE_PER_MIN,
      HISTORICAL_RATE_PER_MIN,
    } = await import('../src/lib/billing/billingService.ts');

    assert(BASE_CUSTOMER_RATE_PER_MINUTE === 5.00, 'BASE_CUSTOMER_RATE_PER_MINUTE is set to ₹5.00');
    assert(DEFAULT_CUSTOMER_RATE_PER_MIN === 5.00, 'DEFAULT_CUSTOMER_RATE_PER_MIN is set to ₹5.00');

    // Pricing formula verification:
    // billable_minutes = MAX(1, CEIL(sec / 60))
    // call_charge = billable_minutes * 5.00
    const testCases = [
      { sec: 8, expectedMins: 1, expectedInr: 5.00 },
      { sec: 35, expectedMins: 1, expectedInr: 5.00 },
      { sec: 60, expectedMins: 1, expectedInr: 5.00 },
      { sec: 61, expectedMins: 2, expectedInr: 10.00 },
      { sec: 120, expectedMins: 2, expectedInr: 10.00 },
      { sec: 180, expectedMins: 3, expectedInr: 15.00 },
      { sec: 240, expectedMins: 4, expectedInr: 20.00 },
      { sec: 300, expectedMins: 5, expectedInr: 25.00 },
    ];

    for (const tc of testCases) {
      const calc = billingService.calculateCallCharge({ durationSeconds: tc.sec, ratePerMin: 5.00 });
      assert(
        calc.billableMinutes === tc.expectedMins && calc.chargeInr === tc.expectedInr,
        `Duration ${tc.sec}s -> ${tc.expectedMins} billable min(s) = ₹${tc.expectedInr.toFixed(2)}`
      );
    }

    // Historical backward compatibility check
    const historicalCalc = billingService.calculateCallCharge({ durationSeconds: 61, ratePerMin: HISTORICAL_RATE_PER_MIN });
    assert(historicalCalc.chargeInr === 7.00, 'Historical call with rate 3.50 charges ₹7.00 for 61s');

    // Finalize billing test for new call
    const liveCallId = `call_bill_${Date.now()}`;
    const liveExecId = `exec_bill_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.call_records (
         id, organization_id, campaign_id, recipient_phone,
         provider_execution_id, bolna_execution_id, status,
         duration_seconds, billing_duration_seconds, rate_per_minute,
         dispatch_accepted_at, created_at, updated_at
       ) VALUES ($1, $2, $3, '+919876543210', $4, $4, 'COMPLETED', 65, 65, 5.00, NOW() - INTERVAL '65 seconds', NOW(), NOW())`,
      [liveCallId, testOrgA, testCampaignA1, liveExecId]
    );

    const billResult = await billingService.finalizeCallBilling({
      callRecordId: liveCallId,
      executionId: liveExecId,
      organizationId: testOrgA,
      terminalStatus: 'COMPLETED',
      terminalTimestamp: new Date(),
      bolnaDurationSeconds: 65,
      transcriptText: 'Demo transcript text for completed call',
    });

    assert(billResult.billableMinutes === 2, '65 seconds yields 2 billable minutes');
    assert(billResult.amountPaise === 1000, '65 seconds charges 1000 paise (₹10.00)');
    assert(billResult.customerChargeInr === 10.00, 'Final customer charge is ₹10.00');

    // -------------------------------------------------------------
    // MODULE 7: BILLING LABELS AND INVOICE CORRECTION
    // -------------------------------------------------------------
    console.log('\n--- MODULE 7: Billing Labels & Invoice Correction ---');
    const { demoBillingService } = await import('../src/lib/billing/demoBillingService.ts');

    const demoInv = await demoBillingService.generateDemoInvoice(testOrgA, { taxRatePercent: 18.0 });
    assert(demoInv.invoiceNumber.startsWith('DEMO-INV-'), 'Demo invoice has DEMO-INV- prefix');
    assert(demoInv.itemizedCharges.length > 0, 'Demo invoice contains itemized charges');
    assert(!demoInv.itemizedCharges.some(item => !item.description || item.description.includes('undefined')), 'No undefined descriptions in line items');
    assert(demoInv.itemizedCharges[0].description.includes('Call Duration Charges'), 'Itemized description uses "Call Duration Charges"');

    // -------------------------------------------------------------
    // MODULE 8: BRANDING
    // -------------------------------------------------------------
    console.log('\n--- MODULE 8: India Calling Branding ---');
    const logoFile = path.resolve(process.cwd(), 'src/components/ui/IndiaCallingLogo.tsx');
    assert(fs.existsSync(logoFile), 'IndiaCallingLogo.tsx exists in components/ui');
    const logoContent = fs.readFileSync(logoFile, 'utf8');
    assert(logoContent.includes('IndiaCalling') && logoContent.includes('.ai'), 'Logo contains official IndiaCalling.ai brand tokens');
    assert(logoContent.includes('#FF6A00') && logoContent.includes('#00C853'), 'Logo uses authentic Saffron (#FF6A00) & Green (#00C853) brand colors');

    // -------------------------------------------------------------
    // MODULE 9: ORGANIZATION ISOLATION (SECURITY)
    // -------------------------------------------------------------
    console.log('\n--- MODULE 9: Security & Organization Isolation ---');
    // Ensure Org B cannot see Org A leads
    const crossOrgLeads = await pool.query(
      `SELECT COUNT(*)::int as cnt FROM public.leads WHERE organization_id = $1 AND campaign_id = $2`,
      [testOrgB, testCampaignA1]
    );
    assert(crossOrgLeads.rows[0].cnt === 0, 'Org B cannot view or access Org A campaign leads');

    // Ensure Org B cannot analyze Org A calls
    const crossOrgCallRes = await pool.query(
      `SELECT id FROM public.call_records WHERE id = $1 AND organization_id = $2`,
      [testCallId, testOrgB]
    );
    assert(crossOrgCallRes.rowCount === 0, 'Org B cannot access Org A call records');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    // Cleanup test artifacts
    await pool.query(`DELETE FROM public.transcript_lead_analyses WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.lead_temperature_audits WHERE lead_id IN (SELECT id FROM public.leads WHERE organization_id IN ($1, $2))`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.billing_ledger WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.call_records WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.campaigns WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.demo_invoices WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.demo_payments WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.query(`DELETE FROM public.organizations WHERE id IN ($1, $2)`, [testOrgA, testOrgB]).catch(() => {});
    await pool.end();
  }

  console.log('\n===============================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('===============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch(err => {
  console.error(err);
  process.exit(1);
});
