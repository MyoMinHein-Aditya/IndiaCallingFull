# INDIA CALLING — POSTPAID PAY-AS-YOU-GO BILLING ARCHITECTURE
## Definitive Specification: Usage-Based Financial Ledger, Margin Mechanics, Invoicing Cycles & Access Governance

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Enterprise SaaS Platform  

---

## 1. Executive Summary & Core Principle

India Calling operates on a **True Postpaid, Usage-Based Pay-As-You-Go SaaS Billing Model**.

### 1.1 The Golden Rule
> **Under NO circumstance may a call be blocked due to a ₹0.00 wallet balance.**  
> Customers do not maintain prepaid balances, purchase recharge packs, or deposit upfront funds. Calls accumulate usage during the active billing cycle. Invoices are generated at the end of each cycle and must be paid by the invoice due date.

### 1.2 Access Suspension Criterion
Calling access is active by default. Outbound calling is suspended **strictly and solely** when:
1. An issued invoice transitions to `OVERDUE` (unpaid after the 7-day payment grace period).
2. Or an organization exceeds its agreed enterprise credit ceiling (if hard enforcement is enabled).

Paying the overdue invoice immediately restores calling access in real time without manual operator intervention.

---

## 2. Customer Pricing & Decimal-Safe Charge Formula

### 2.1 Default Telephony Rate
- **Standard Postpaid Rate:** **₹3.50 per billable minute**.
- **Billing Increment:** 60-second commercial increment (calls rounded up to the nearest billable minute) or exact fractional per-second prorated billing based on enterprise contract.
- Standard Per-Minute Formula:
  $$\text{Billable Minutes} = \left\lceil \frac{\text{Verified Duration in Seconds}}{60} \right\rceil$$
  $$\text{Customer Charge (INR)} = \text{Billable Minutes} \times 3.50$$
- Unanswered, busy, failed, or zero-duration calls incur **₹0.00 charge**.

### 2.2 Margin & Cost Analysis (Bolna vs India Calling)
Bolna's execution runtime incurs variable infrastructure costs per call minute:
- Platform fee: ~₹1.60 / min
- Telephony carrier transit (Plivo/Exotel): ~₹0.70 / min
- Transcriber (Deepgram Nova-3): ~₹0.25 / min
- LLM inference (GPT-4.1-mini): ~₹0.15 / min
- TTS synthesis (ElevenLabs Turbo 2.5): ~₹0.20 / min
- **Total Provider COGS:** ~₹2.90 / minute
- **India Calling Customer Price:** ₹3.50 / minute
- **Gross Margin:** **₹0.60 / minute (17.1% baseline gross margin)**. At higher volumes (>50,000 minutes/month), BYOK wholesale provider arrangements reduce COGS to ₹1.80/min, expanding gross margins to **48.5%**.

---

## 3. Postpaid Usage Accumulation Workflow

```
[ Call Ends: Carrier Disconnects ]
               │
               ▼
   [ Bolna Webhook Dispatch ]
               │  (status == "completed", verified duration, cost breakdown)
               ▼
   [ India Calling Webhook Handler: /api/webhooks/bolna ]
               │
               ├─► Check duplicate delivery (idempotency by execution_id)
               ├─► If duration == 0 or status != "completed" ──► Charge = ₹0.00
               │
               ├─► Calculate Billable Amount: ceil(duration/60) * 3.50
               │
               ├─► ACID DB Transaction:
               │    1. Update call_records:
               │       - billable_seconds = duration
               │       - billable_amount_inr = calculated_charge
               │       - billing_status = 'UNBILLED'
               │    2. Update organizations:
               │       - unbilled_usage_inr = unbilled_usage_inr + calculated_charge
               │
               ▼
[ Usage Logged in Unbilled Ledger — ZERO Pre-authorization / Top-up Required ]
```

---

## 4. Billing Cycles & Automated Invoicing Engine

### 4.1 Supported Billing Cycles
- **Weekly Cycle:** Runs from Monday 00:00:00 IST to Sunday 23:59:59 IST. Invoice generated on Monday morning.
- **Monthly Cycle (Default):** Runs from the 1st of the calendar month 00:00:00 IST to the last day 23:59:59 IST. Invoice generated on the 1st of the subsequent month.

### 4.2 Invoice Data Structure & Tax Calculations
Every invoice includes statutory Indian tax compliance elements:
1. **Invoice Number:** Sequential, tenant-prefixed format: `INV-YYYYMM-XXXX` (e.g. `INV-202611-0042`).
2. **Organization Legal Details:** Registered legal name, address, GSTIN (15-digit Goods & Services Tax Identification Number), PAN.
3. **Usage Summary:** Total calls dispatched, connected calls, total conversation seconds, total billable minutes.
4. **Itemized Rate:** ₹3.50 per minute.
5. **Tax Computation:**
   - **Subtotal:** $\sum \text{Billable Amount}$
   - **CGST (9%) + SGST (9%)** (for intra-state supplies in Karnataka) OR **IGST (18%)** (for inter-state supplies across India).
   - **Total Amount Due:** $\text{Subtotal} + 18\%\text{ GST}$.
6. **Payment Terms:** Net-7 Days. `due_date = issue_date + 7 days`.

### 4.3 Invoice Lifecycle State Machine
```
[ Cycle Closes ]
       │
       ▼
    "ISSUED" ──(Paid within 7 days)──► "PAID" (Usage resets, receipt issued)
       │
       │ (Past Due Date without payment)
       ▼
   "OVERDUE" ──► Triggers Outbound Call Suspension Notice
       │
       ▼ (Tenant pays via Razorpay / NEFT)
    "PAID"   ──► Instant Calling Restoration
```

---

## 5. Credit Ceiling & Access Control Guardrails

1. **Assigned Credit Limit:**
   - Default Tier: **₹25,000.00**.
   - Enterprise Tier: **₹100,000.00** to **₹500,000.00** based on credit assessment.
2. **Alert Thresholds:**
   - **80% Utilization:** In-app notification and email advisory sent to organization owner.
   - **100% Soft Ceiling:** Advisory that cycle billing will occur shortly.
3. **Hard Suspension Trigger:**
   - Outbound calling is halted ONLY if `organizations.calling_suspended == true`.
   - `calling_suspended` is set to `true` when:
     - An invoice reaches `OVERDUE` status (unpaid after `due_date`).
     - Or tenant unbilled usage exceeds 120% of hard credit ceiling without enterprise waiver.
4. **Pre-call Verification Logic:**
```typescript
export async function verifyOrganizationCallingAccess(orgId: string): Promise<{ allowed: boolean; reason?: string }> {
  const org = await db.query(
    `SELECT calling_suspended, suspension_reason, credit_limit_inr, unbilled_usage_inr 
     FROM public.organizations WHERE id = $1`,
    [orgId]
  );
  if (!org.rows[0]) return { allowed: false, reason: 'Organization not found' };
  
  if (org.rows[0].calling_suspended) {
    return { 
      allowed: false, 
      reason: org.rows[0].suspension_reason || 'Calling suspended due to overdue invoice. Please settle outstanding invoice.' 
    };
  }

  // Check if any invoice is currently OVERDUE past due date
  const overdueCheck = await db.query(
    `SELECT invoice_number, total_amount_inr, due_date 
     FROM public.invoices 
     WHERE organization_id = $1 AND status = 'OVERDUE' AND due_date < NOW()`,
    [orgId]
  );

  if (overdueCheck.rowCount > 0) {
    const inv = overdueCheck.rows[0];
    return {
      allowed: false,
      reason: `Calling access suspended: Invoice ${inv.invoice_number} (₹${parseFloat(inv.total_amount_inr).toFixed(2)}) is overdue since ${new Date(inv.due_date).toLocaleDateString()}. Please settle to resume calling.`
    };
  }

  return { allowed: true };
}
```
Notice: **Zero balance is completely ignored.** Calling proceeds freely as long as there are no overdue unpaid invoices!
