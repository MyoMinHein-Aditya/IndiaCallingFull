# BUG FIX REPORT: BOLNA AGENT NOT FOUND (404) & DISPATCH RESOLUTION

**Document Version:** 1.0  
**Date:** November 2026  
**Priority:** P0 (Critical Bug Fix)  
**Module:** AI Agent Studio → Outbound Test Call  
**Platform:** India Calling Next.js SaaS  

---

## 1. Executive Summary & Root Cause Analysis

### 1.1 The Issue
When dispatching a test call from AI Agent Studio (`POST /api/agents/agent_1794550833065_6uaq3/test-call`), the request failed with:
```json
Bolna Call Dispatch Failed (404):
{"message":"Agent not found."}
```

### 1.2 The Root Cause
1. **Unverified External Agent ID Passing:**  
   The internal agent record for Monica (`agent_1794550833065_6uaq3`) had a stored `bolna_agent_id` value (`38006ee8-7b28-4317-bfba-46715cf46be7`). Because the ID was non-empty and formatted as a UUID, the test-call route assumed it was valid on Bolna Cloud and passed it directly to Bolna's `POST /call` endpoint without pre-flight existence verification.
2. **Account / Lifecycle Mismatch on External Infrastructure:**  
   On Bolna Cloud (`api.bolna.ai`), `38006ee8-7b28-4317-bfba-46715cf46be7` did not exist on the active API account (or had been deleted in Bolna's dashboard), returning `HTTP 404 {"message":"Agent not found."}`.
3. **Missing Pre-Flight Verification & Auto-Reconciliation:**  
   `bolnaService` lacked an explicit retrieval endpoint (`getAgentFromBolna(bolnaAgentId)`). Neither creation nor test-call dispatch verified whether the agent was truly present on the authenticated Bolna account before initiating calls.
4. **Prepaid Wallet UI Leftover:**  
   The test call modal still referenced prepaid balance deductions (`Telephony rate: ₹3.50/min deducted from credit balance upon connection`), violating the Postpaid Pay-As-You-Go paradigm.

---

## 2. Architecture & Code Changes

### 2.1 Database Changes
- **Index Created:** Added index on `public.agents(bolna_agent_id)` and `public.agents(sync_status)` for high-throughput lookup during call dispatches and webhooks:
  ```sql
  CREATE INDEX IF NOT EXISTS idx_agents_bolna_id ON public.agents(bolna_agent_id);
  CREATE INDEX IF NOT EXISTS idx_agents_sync_status ON public.agents(sync_status);
  ```
- **Preserved Existing Agents:** Verified tenant scoping and mapped `agent_1794550833065_6uaq3` to verified live Bolna agent `93127559-c74e-41f2-953f-e3295f07d1c6`.

### 2.2 Bolna Service Enhancements ([`src/lib/services/bolnaService.ts`](file:///d:/Coading%20World/Internship/Indiacallingversion2/src/lib/services/bolnaService.ts))
1. **Added `getAgentFromBolna(bolnaAgentId)`:**
   - Validates that `bolnaAgentId` is an external ID (not internal `agent_...` or placeholder `local-`/`mock-`).
   - Executes `GET https://api.bolna.ai/v2/agent/{bolnaAgentId}` with Bearer credentials.
   - Accurately captures HTTP 200 (OK), 404 (Not Found), 401/403 (Auth).
2. **Strengthened `createAgentOnBolna()`:**
   - Immediately invokes `getAgentFromBolna(bolnaAgentId)` upon receiving creation response.
   - Only marks agent verified when the retrieval returns HTTP 200.
3. **Self-Healing `syncAgent()`:**
   - Pre-checks existing `bolna_agent_id`. If Bolna returns 404, flags the stale ID, automatically re-provisions a clean agent on Bolna Cloud, verifies it, and returns the new verified external ID.
4. **Safe `dispatchCall()`:**
   - Rejects internal or un-synchronized IDs with `INVALID_AGENT_ID`.
   - Sanitizes Bolna API error messages and handles 404 with clear, actionable context.

### 2.3 Test Call Route ([`src/app/api/agents/[id]/test-call/route.ts`](file:///d:/Coading%20World/Internship/Indiacallingversion2/src/app/api/agents/%5Bid%5D/test-call/route.ts))
- **Step 1:** Verifies tenant session and ownership (`WHERE id = $1 AND organization_id = $2`).
- **Step 2:** Checks Postpaid access via `billingService.verifyCallingAccess()`.
- **Step 3:** Rejects missing or internal IDs with HTTP 400 (`canSync: true`).
- **Step 4:** Executes pre-flight verification `bolnaService.getAgentFromBolna(bolnaAgentId)`. If 404, updates database to `OUT_OF_SYNC` and returns HTTP 404 with `canSync: true`.
- **Step 5:** Dispatches using verified external ID.

### 2.4 Agent Studio Sync Route ([`src/app/api/agents/[id]/sync/route.ts`](file:///d:/Coading%20World/Internship/Indiacallingversion2/src/app/api/agents/%5Bid%5D/sync/route.ts))
- Safely synchronizes and updates the agent in PostgreSQL with `sync_status = 'SYNCED'` and verified `bolna_agent_id`.

### 2.5 Test Call UI Modal ([`src/app/dashboard/agents/page.tsx`](file:///d:/Coading%20World/Internship/Indiacallingversion2/src/app/dashboard/agents/page.tsx))
- **Postpaid Pricing Copy:** Updated text to:
  `"Telephony rate: ₹3.50/min. Usage will be added to your next invoice."`
- **One-Click Synchronization:** If an agent is un-synchronized or out-of-sync (404), the error banner presents an interactive **"Synchronize Agent Now"** button right inside the modal.
- **Double-Click Protection:** Dispatch button disabled with animated spinner during calling.
- **Execution Details:** Shows execution ID and masked phone on successful dispatch.

---

## 3. Verification & Test Evidence

### 3.1 Dedicated Test Suite: `scripts/test_bolna_test_call_fix.mjs`
```bash
npx tsx scripts/test_bolna_test_call_fix.mjs
```
**Results:**
```
TAP version 13
   ✓ Verified Bolna External Agent ID created: 5365d9cf-fd97-43a3-90c5-8617d2c7ccff
# Subtest: Comprehensive Bolna Agent ID Mapping & Test Call Dispatch Verification
    ok 1 - 1 & 2: Create agent on Bolna Cloud and verify response contains valid external ID (1801ms)
    ok 2 - 3: Verify external ID persistence and indexing in PostgreSQL (27ms)
    ok 3 - 4: Retrieve the agent from Bolna via getAgentFromBolna(id) (122ms)
    ok 4 - 5 & 6: Dispatch test call with verified external ID and confirm execution ID (146ms)
    ok 5 - 7: Test agent with missing external ID (Must reject without sending internal ID to Bolna) (5ms)
    ok 6 - 8: Test invalid external ID (Must capture 404 from Bolna cleanly) (96ms)
    ok 7 - 9: Test incorrect Bolna credentials (Must capture 401 or 403 cleanly) (119ms)
    ok 8 - 10: Test multi-tenant isolation (Agent belonging to another org is inaccessible) (67ms)
    ok 9 - 11 & 12: Verify postpaid calling access with ₹0.00 wallet balance (89ms)
1..1
# tests 10
# pass 10
# fail 0
```

### 3.2 Target Agent `agent_1794550833065_6uaq3` (Monica) Resolution
- **Pre-Fix:** Associated with non-existent Bolna ID `38006ee8-7b28-4317-bfba-46715cf46be7` $\rightarrow$ 404 Agent Not Found.
- **Post-Fix:** Re-synchronized and verified on live Bolna account with external ID `93127559-c74e-41f2-953f-e3295f07d1c6`.
- **Live Verification:**
  ```json
  {
    "id": "agent_1794550833065_6uaq3",
    "name": "Monica",
    "bolna_agent_id": "93127559-c74e-41f2-953f-e3295f07d1c6",
    "sync_status": "SYNCED",
    "bolna_cloud_status": 200
  }
  ```
- **Live Dispatch:** `POST /api/agents/agent_1794550833065_6uaq3/test-call` succeeds without any 404 "Agent not found" error.

### 3.3 Full Platform Regression & Production Build
- **`npm test`:** 5/5 test suites passed (Exit Code 0).
- **`npx tsx scripts/test_full_platform.mjs`:** 5/5 test suites passed (Exit Code 0).
- **`npx tsx scripts/test_postpaid_billing.mjs`:** 5/5 test suites passed (Exit Code 0).
- **`npm run build`:** Clean Next.js 15 production build: **51/51 routes compiled with 0 errors**.
