/**
 * India Calling v2 — Master Verification & Release Orchestrator
 * Runs tests for all 11 User Modules
 */

import { spawn } from 'node:child_process';

const testSuites = [
  { phase: 'Core Platform', name: 'Unit & Multi-Tenant Schema Suite', file: 'scripts/unit_tests.mjs' },
  { phase: 'Phase 1', name: 'Workspace & Profile Management', file: 'scripts/test_phase1.mjs' },
  { phase: 'Phase 2', name: 'Agent Studio Natural Language Prompt Builder', file: 'scripts/test_phase2_agent_studio.mjs' },
  { phase: 'Phase 3', name: 'Knowledge Base Multi-Source RAG', file: 'scripts/test_phase3_knowledge.mjs' },
  { phase: 'Phase 4', name: 'Client Leads Management & CSV Ingestion', file: 'scripts/test_phase4_leads.mjs' },
  { phase: 'Phase 5', name: 'Campaign Management & Bolna Batch Dispatch', file: 'scripts/test_phase5_campaigns.mjs' },
  { phase: 'Phase 6', name: 'Call Management & Call Intelligence', file: 'scripts/test_phase6_calls.mjs' },
  { phase: 'Phase 7', name: 'Appointments & Business Calendar Management', file: 'scripts/test_phase7_appointments.mjs' },
  { phase: 'Phase 8', name: 'Customer Integrations & CRM Webhooks', file: 'scripts/test_phase8_webhooks.mjs' },
  { phase: 'Phase 9', name: 'User Notifications & Preferences', file: 'scripts/test_phase9_notifications.mjs' },
  { phase: 'Phase 10', name: 'Client Postpaid Billing, Invoicing & GST', file: 'scripts/test_phase10_client_billing.mjs' },
  { phase: 'Phase 11', name: 'Client Legal & Compliance Controls', file: 'scripts/test_phase11_compliance.mjs' },
];

async function runTest(suite) {
  return new Promise((resolve) => {
    const child = spawn('npx', ['tsx', suite.file], {
      stdio: 'inherit',
      shell: true,
      env: process.env,
    });
    child.on('close', (code) => {
      resolve(code === 0);
    });
  });
}

async function main() {
  console.log('========================================================================');
  console.log(' INDIA CALLING v2 — COMPLETE USER MODULE RELEASE VERIFICATION');
  console.log(' Auditing All 11 Client Modules & Core Platform Subsystems');
  console.log('========================================================================\n');

  let passed = 0;
  const results = [];

  for (let i = 0; i < testSuites.length; i++) {
    const suite = testSuites[i];
    console.log(`\n------------------------------------------------------------------------`);
    console.log(`[${i + 1}/${testSuites.length}] EXECUTING: ${suite.phase} — ${suite.name}`);
    console.log(`------------------------------------------------------------------------`);
    
    const start = Date.now();
    const success = await runTest(suite);
    const duration = Date.now() - start;

    results.push({ ...suite, success, duration });
    if (success) {
      passed++;
      console.log(`>>> RESULT: PASSED (${duration}ms)\n`);
    } else {
      console.error(`>>> RESULT: FAILED (${duration}ms)\n`);
    }
  }

  console.log('\n========================================================================');
  console.log(' FINAL VERIFICATION SUMMARY MATRIX');
  console.log('========================================================================');
  results.forEach((r, idx) => {
    const status = r.success ? '✅ PASS' : '❌ FAIL';
    console.log(`${String(idx + 1).padStart(2, ' ')}. [${status}] ${r.phase.padEnd(14, ' ')} ${r.name.padEnd(50, ' ')} (${r.duration}ms)`);
  });
  console.log('========================================================================');
  console.log(`TOTAL SUITES: ${testSuites.length} | PASSED: ${passed} | FAILED: ${testSuites.length - passed}`);
  console.log('========================================================================\n');

  if (passed !== testSuites.length) {
    process.exit(1);
  }
}

main();
