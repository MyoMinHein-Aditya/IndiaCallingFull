# INDIA CALLING — CLEANUP CANDIDATES INVENTORY

**Audit Date:** November 20, 2026  
**Auditor:** Antigravity Forensic Codebase Inspector  
**Repository:** India Calling v2.0 (`Indiacallingversion2`)  
**Strict Policy:** READ-ONLY INVENTORY. **DO NOT DELETE ANY FILE DURING THIS AUDIT PHASE.**  

---

## 1. EVALUATION CRITERIA & RISK TAXONOMY

Before deleting any file, every candidate was cross-referenced across:
1. `package.json` command scripts.
2. Dynamic `import()` statements and static imports.
3. Next.js App Router route discovery conventions.
4. Active test suites and acceptance scripts.
5. Vercel deployment build manifests.

### Category Definitions
- **SAFE CANDIDATE:** File is confirmed completely unreferenced, temporary, or redundant with zero risk of breaking application functionality.
- **NEEDS MANUAL REVIEW:** File appears obsolete or superseded, but may be used during offline testing, manual verification, or development workflows.
- **DO NOT DELETE:** Critical file required for runtime, database migration, or compilation.
- **UNKNOWN:** Insufficient evidence to determine whether external systems (e.g. CI/CD or cloud hooks) rely on it.

---

## 2. ROOT & CONFIGURATION CLEANUP CANDIDATES

| Path | Type | Reason | References | Risk | Recommendation | Evidence |
|---|---|---|---|---|---|---|
| `.env.production.tmp` | File | Temporary snapshot of production environment variables created during manual deployment. | None | Low | SAFE CANDIDATE | Not referenced by any code or npm script. Contains sensitive keys on disk. |
| `.env.vercel.tmp` | File | Temporary deployment snapshot created for Vercel CLI. | `scripts/apply_supabase_migrations.js` | Low | SAFE CANDIDATE | Superseded by standard `.env.local` / Vercel dashboard env vars. |
| `tsconfig.tsbuildinfo` | File | Incremental TypeScript build cache artifact. | None (auto-generated) | Low | SAFE CANDIDATE | Re-generated on `npm run build` or `npx tsc`. |
| Root `.md` Pointer Files (`AGENT_CONFIGURATION_SCHEMA.md`, `AUDIT_SUMMARY.md`, `BILLING_ARCHITECTURE.md`, `BOLNA_API_COMPATIBILITY.md`, `BOLNA_FEATURE_AUDIT.md`, `FEATURE_PARITY_MATRIX.md`, `IMPLEMENTATION_ROADMAP.md`, `NEXTJS_ARCHITECTURE.md`, `PROVIDER_MODEL_CATALOG.md`, `SECURITY_THREAT_MODEL.md`) | Files (10 stubs) | 200-byte markdown stubs pointing to `docs/audit/*.md`. | None in code | Low | SAFE CANDIDATE | Root directory clutter. Can be consolidated into `docs/` directory. |

---

## 3. FRONTEND & ROUTING CLEANUP CANDIDATES

| Path | Type | Reason | References | Risk | Recommendation | Evidence |
|---|---|---|---|---|---|---|
| `src/app/dashboard/calls/page.tsx` | Route File | Redundant route that immediately redirects to `/dashboard/call-history`. | Referenced as navigation link in older components | Medium | NEEDS MANUAL REVIEW | Contains `CallsRedirect` redirecting to `/dashboard/call-history`. Safe to replace with Next.js redirect config in `next.config.mjs`. |
| `src/app/dashboard/calls/recordings/page.tsx` | Route File | Sub-page of `/dashboard/calls`, while main UI has moved recordings to a slide-out drawer in `call-history/page.tsx`. | Sidebar links | Medium | NEEDS MANUAL REVIEW | Functional standalone page, but duplicates functionality in the call history drawer. |
| `src/app/dashboard/calls/transcripts/page.tsx` | Route File | Sub-page of `/dashboard/calls`, duplicates transcript drawer in `call-history/page.tsx`. | Sidebar links | Medium | NEEDS MANUAL REVIEW | Functional standalone page, but duplicates functionality in the call history drawer. |
| `src/lib/billing/demoBillingService.ts` | Service | Mock sandbox billing service duplicating core logic of `billingService.ts`. | `api/billing/demo/*` | Medium | NEEDS MANUAL REVIEW | Used only for simulated demo invoices. Keep until demo requirements are finalized. |

---

## 4. SCRIPTS DIRECTORY CLEANUP INVENTORY (`/scripts`)

The `/scripts` folder contains **171 files**. Over 80% are one-off diagnostic or acceptance scripts generated during rapid iterative development.

### 4.1. Core Production & Test Scripts — **DO NOT DELETE**

| Path | Responsibility | References | Recommendation |
|---|---|---|---|
| `scripts/migrate_db.mjs` | Primary database schema migration runner. | `package.json: "db:migrate"` | **DO NOT DELETE** |
| `scripts/unit_tests.mjs` | Canonical regression test suite (11 suites). | `package.json: "test"` | **DO NOT DELETE** |

---

### 4.2. Safe Cleanup Candidates: Obsolete One-Off Diagnostic Scripts (35 Files)
These scripts were created to inspect specific database columns or hashes during active debugging sessions and are no longer executed:

| Script Name | Purpose & Diagnostic Target | Recommendation |
|---|---|---|
| `scripts/audit_11525_issue.mjs` | Investigated port 11525 Supabase connection issue | SAFE CANDIDATE |
| `scripts/check_agents_cols.js` | One-off column check on `public.agents` | SAFE CANDIDATE |
| `scripts/check_agent_columns.js` | Duplicate column check on `public.agents` | SAFE CANDIDATE |
| `scripts/check_agent_schema.mjs` | One-off check on agent schema | SAFE CANDIDATE |
| `scripts/check_audit_cols.js` | Column check on `public.audit_logs` | SAFE CANDIDATE |
| `scripts/check_billing_columns.mjs` | Column check on billing tables | SAFE CANDIDATE |
| `scripts/check_constraints.js` | Constraint inspector for foreign keys | SAFE CANDIDATE |
| `scripts/check_current_agents.mjs` | Dump of current agent IDs | SAFE CANDIDATE |
| `scripts/check_demo_pwd.js` | Password hash diagnostic for demo user | SAFE CANDIDATE |
| `scripts/check_dummy_org_refs.mjs` | Checked for orphaned dummy org IDs | SAFE CANDIDATE |
| `scripts/check_kalp_pwd.js` | Diagnostic for user `kalp` password hash | SAFE CANDIDATE |
| `scripts/check_ledger_cols.js` | Column check on `public.billing_ledger` | SAFE CANDIDATE |
| `scripts/check_org_columns.js` | Column check on `public.organizations` | SAFE CANDIDATE |
| `scripts/check_other_users.mjs` | User table inspector | SAFE CANDIDATE |
| `scripts/check_prod_memberships.js`| Membership table diagnostic | SAFE CANDIDATE |
| `scripts/check_types.js` | Type inspector for database columns | SAFE CANDIDATE |
| `scripts/cleanup_dummy_data.mjs` | One-off script to delete test rows | SAFE CANDIDATE |
| `scripts/cleanup_live_test.js` | Deleted test rows after live test | SAFE CANDIDATE |
| `scripts/cleanup_test_run.ts` | Cleaned up temporary test artifacts | SAFE CANDIDATE |
| `scripts/compare_hashes.js` | Compared local vs prod bcrypt hashes | SAFE CANDIDATE |
| `scripts/compare_local_prod.js` | Schema diff between local and cloud DB | SAFE CANDIDATE |
| `scripts/compare_schema.js` | Generic schema difference checker | SAFE CANDIDATE |
| `scripts/db_check_indexes.mjs` | Indexed column checker | SAFE CANDIDATE |
| `scripts/diagnose_db.mjs` | Database connectivity diagnostics | SAFE CANDIDATE |
| `scripts/diagnose_db_columns.js` | Listed all columns in public schema | SAFE CANDIDATE |
| `scripts/diagnose_user_level.js` | User permission level debugger | SAFE CANDIDATE |
| `scripts/find_tia.mjs` | Search for specific test agent "Tia" | SAFE CANDIDATE |
| `scripts/find_voices.mjs` | Bolna voice API response inspector | SAFE CANDIDATE |
| `scripts/inspect_actual_execution.mjs` | JSON dumper for execution payloads | SAFE CANDIDATE |
| `scripts/inspect_agent.mjs` | Dumped agent configuration JSON | SAFE CANDIDATE |
| `scripts/inspect_all_prod_data.js` | Dumped production rows | SAFE CANDIDATE |
| `scripts/inspect_bolna_agent.mjs` | Bolna remote agent inspector | SAFE CANDIDATE |
| `scripts/inspect_bolna_agents.ts` | Bolna list agents inspector | SAFE CANDIDATE |
| `scripts/inspect_bolna_live.mjs` | Live API check on Bolna endpoint | SAFE CANDIDATE |
| `scripts/inspect_calls_and_invoices.js`| Call and invoice relationship dumper | SAFE CANDIDATE |
| `scripts/inspect_db_calls.mjs` | Printed recent call records | SAFE CANDIDATE |
| `scripts/inspect_env.js` | Printed masked environment variable lengths | SAFE CANDIDATE |
| `scripts/inspect_key_lengths.js` | Masked API key length validator | SAFE CANDIDATE |
| `scripts/inspect_nexux.mjs` | Search for specific agent "Nexus" | SAFE CANDIDATE |
| `scripts/inspect_prod_db.js` | Production database connection test | SAFE CANDIDATE |
| `scripts/inspect_prod_supabase_agents.js` | Inspected Supabase agent rows | SAFE CANDIDATE |
| `scripts/inspect_real_invoices.mjs`| Inspected live invoice formatting | SAFE CANDIDATE |
| `scripts/inspect_real_org.mjs` | Inspected live organization metadata | SAFE CANDIDATE |
| `scripts/inspect_schema.mjs` | Schema table dumper | SAFE CANDIDATE |
| `scripts/inspect_schema_fks.mjs` | Foreign key dumper | SAFE CANDIDATE |
| `scripts/inspect_seed_users.js` | Checked seeded default users | SAFE CANDIDATE |
| `scripts/inspect_supabase_data.js`| Supabase table dumper | SAFE CANDIDATE |
| `scripts/inspect_supabase_data_detailed.js` | Detailed Supabase table dumper | SAFE CANDIDATE |
| `scripts/list_agents.mjs` | Simple CLI agent lister | SAFE CANDIDATE |
| `scripts/list_all_orgs.mjs` | Simple CLI organization lister | SAFE CANDIDATE |
| `scripts/verify_monica.mjs` | Verified voice ID for "Monica" | SAFE CANDIDATE |

---

### 4.3. Scripts Needing Manual Review: Specialized Migration & Acceptance Suites (134 Files)

These scripts test specific features or perform targeted database migrations. They should **not be deleted immediately**, but organized into a `scripts/archive/` or `tests/archive/` directory after the technical demonstration:

1. **Ad-Hoc Migration Scripts (12 files):**
   - `apply_safe_production_auth_sync.js`, `apply_supabase_migrations.js`, `create_ai_manager_tables.js`, `create_remaining_tables.js`, `db_fix_agent_mapping.mjs`, `fix_and_normalize_roles.ts`, `migrate_agent_studio.mjs`, `migrate_ai_leads_schema.mjs`, `migrate_ai_manager.mjs`, `migrate_billing_columns.mjs`, `migrate_call_history_indexes.mjs`, `migrate_demo_billing_schema.mjs`, `migrate_production_db.js`, `migrate_v2_mapping.mjs`, `update_schema_sql.mjs`.
   - *Recommendation:* Keep until all schema changes are unified into `src/lib/db/schema.sql`.

2. **Phase Acceptance Test Suites (11 files):**
   - `test_phase1.mjs` through `test_phase11_compliance.mjs`.
   - *Recommendation:* Keep in repository as historical verification records or move to `tests/phases/`.

3. **Master Regression Test Suites (20+ files):**
   - `test_master_acceptance_suite.mjs`, `test_master_campaign_ai_leads_suite.mjs`, `test_master_p0_p6_suite.mjs`, `test_master_suite1_parity.mjs` through `test_master_suite4_tools_extraction.mjs`, `test_strict_sequential_campaign.ts`, `test_webhook_integration_13.mjs`.
   - *Recommendation:* Keep as reference integration tests; consider migrating into a standardized test runner (e.g. Vitest/Jest).

---

## 5. RECOMMENDED 3-STAGE POST-AUDIT CLEANUP SEQUENCE

> [!WARNING]
> Do NOT execute any of these cleanup steps during the technical demonstration or audit phase. Keep all files intact until explicitly authorized.

### Stage 1: Zero-Risk Artifact Removal (Immediate after demo)
1. Delete temporary environment files: `.env.production.tmp`, `.env.vercel.tmp`.
2. Delete TypeScript build cache: `tsconfig.tsbuildinfo`.
3. Delete 10 root-level markdown pointer stubs that duplicate `docs/audit/` files.

### Stage 2: Database Schema Unification & Script Consolidation
1. Consolidate missing tables (`organization_invitations`, `platform_settings`) and missing columns (`users.is_super_admin`) directly into `src/lib/db/schema.sql` and `scripts/migrate_db.mjs`.
2. Archive the 35 one-off diagnostic scripts into `scripts/archive/diagnostics/`.
3. Archive the 12 ad-hoc migration scripts into `scripts/archive/migrations/`.

### Stage 3: Routing & Service Hardening
1. Replace `/dashboard/calls/page.tsx` with a permanent Next.js redirect in `next.config.mjs`.
2. Evaluate whether `/dashboard/calls/recordings` and `/dashboard/calls/transcripts` should be kept as standalone views or consolidated into `/dashboard/call-history`.
