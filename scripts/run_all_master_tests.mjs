/**
 * India Calling — Master Test Orchestrator
 * Runs all 4 Master Test Suites (P0 Suites 1, 2, 3, 4)
 */

import { spawn } from 'node:child_process';
import path from 'node:path';

const suites = [
  { name: 'Suite 1: Complete Agent Configuration & Bolna Parity (P0)', file: 'scripts/test_master_suite1_parity.mjs' },
  { name: 'Suite 2: Conversation Behaviour, Knowledge & Guardrails (P0)', file: 'scripts/test_master_suite2_behaviour.mjs' },
  { name: 'Suite 3: Voice, Language & Pronunciation Quality (P0)', file: 'scripts/test_master_suite3_pronunciation.mjs' },
  { name: 'Suite 4: Tools, Transfer, Indian Calendar & Lead Extractions (P0)', file: 'scripts/test_master_suite4_tools_extraction.mjs' },
];

async function runCommand(file) {
  return new Promise((resolve) => {
    const child = spawn('npx', ['tsx', file], {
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
  console.log(' INDIA CALLING — AGENT STUDIO & SUB-AGENT MASTER ACCEPTANCE SUITES');
  console.log(' Executing P0 Verification Across All 4 Acceptance Test Suites');
  console.log('========================================================================\n');

  let passedSuites = 0;
  for (let i = 0; i < suites.length; i++) {
    const suite = suites[i];
    console.log(`\n>>> STARTING ${suite.name} (${i + 1}/${suites.length})`);
    const success = await runCommand(suite.file);
    if (success) {
      console.log(`>>> PASSED: ${suite.name}\n`);
      passedSuites++;
    } else {
      console.error(`>>> FAILED: ${suite.name}\n`);
    }
  }

  console.log('========================================================================');
  console.log(` MASTER SUITE RESULTS: ${passedSuites}/${suites.length} SUITES PASSED`);
  console.log('========================================================================');

  if (passedSuites === suites.length) {
    console.log('ALL 4 MASTER ACCEPTANCE TEST SUITES PASSED WITH 100% SUCCESS.');
    process.exit(0);
  } else {
    console.error('ONE OR MORE MASTER ACCEPTANCE SUITES FAILED.');
    process.exit(1);
  }
}

main();
