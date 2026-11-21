# INDIA CALLING — POSTPAID PAY-AS-YOU-GO BILLING ARCHITECTURE
## Definitive Specification: Canonical Financial Ledger, Global ₹5.00/Min Pricing, Support Charges & Portal Synchronization

**Document Version:** 3.0  
**Date:** November 2026  
**Target:** India Calling Enterprise SaaS Platform  

---

## 1. Executive Summary & Core Principle

India Calling operates on a **True Postpaid, Usage-Based Pay-As-You-Go SaaS Billing Model** governed by a **single canonical source of truth** shared between Organization Billing and Super Admin.

### 1.1 The Golden Rule
> **Under NO circumstance may a call be blocked due to a ₹0.00 wallet balance.**  
> Customers do not maintain prepaid balances, purchase recharge packs, or deposit upfront funds. Calls accumulate usage during the active billing cycle. Invoices are generated at the end of each cycle and must be paid by the invoice due date.

### 1.2 Access Suspension Criterion
Calling access is active by default. Outbound calling is suspended **strictly and solely** when:
1. An issued invoice transitions to `OVERDUE` (unpaid after the 7-day payment grace period).
2. Or an organization exceeds its agreed enterprise credit ceiling (if hard enforcement is enabled).

Paying the overdue invoice immediately restores calling access in real time without manual operator intervention.

---

## 2. Global Call Pricing & Decimal-Safe Charge Formula

### 2.1 Authoritative Standard Platform Rate
- **Standard Postpaid Rate:** **₹5.00 per billable minute** for all newly accepted billable calls across every organization.
- **Billing Increment:** Commercial ceiling rounding:
  $$\text{billable\_minutes} = \max\left(1, \left\lceil \frac{\text{billing\_duration\_seconds}}{60} \right\rceil\right)$$
  $$\text{call\_usage\_amount} = \text{billable\_minutes} \times \text{applicable\_rate} \quad (\text{applicable\_rate} = ₹5.00)$$

### 2.2 Historical Pricing Preservation
- Historical finalized billing records retain their original rate (**₹3.50/minute** for calls billed prior to the rate effective date).
- Finalized invoices (such as `INV-202611-4881`) and their original line-item rate snapshots remain immutable.

### 2.3 Support & Setup Charges
Configured support categories are itemized separately on canonical invoices and billing summaries:
- **Quick Setup Support:** ₹500.00
- **Standard Support:** ₹1,500.00
- **Special Support:** ₹3,000.00

### 2.4 Pre-Tax Subtotal & Statutory 18% GST Computation
$$\text{Pre-Tax Subtotal} = \text{Call Usage Amount} + \text{Applicable Support Charges} + \text{Configured Platform Fees}$$
$$\text{GST (18\%)} = \text{Pre-Tax Subtotal} \times 0.18 \quad (\text{CGST 9\%} + \text{SGST 9\% / IGST 18\%})$$
$$\text{Final Invoice Total} = \text{Pre-Tax Subtotal} + \text{GST}$$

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
               ├─► Calculate Billable Amount: ceil(duration/60) * 5.00
               │
               ├─► ACID DB Transaction:
               │    1. Update call_records:
               │       - billable_seconds = billedMinutes * 60
               │       - billable_amount_inr = calculated_charge
               │       - rate_per_minute = 5.0000
               │       - billing_status = 'UNBILLED'
               │    2. Update organizations:
               │       - unbilled_usage_inr = unbilled_usage_inr + calculated_charge
               │
               ▼
[ Usage Logged in Canonical Ledger — ZERO Pre-authorization / Top-up Required ]
```

---

## 4. Billing Cycles & Automated Invoicing Engine

### 4.1 Supported Billing Cycles
- **Weekly Cycle:** Runs from Monday 00:00:00 IST to Sunday 23:59:59 IST.
- **Monthly Cycle (Default):** Runs from the 1st of the calendar month 00:00:00 IST to the last day 23:59:59 IST.

### 4.2 Invoice Data Structure & Tax Calculations
Every invoice includes statutory Indian tax compliance elements:
1. **Invoice Number:** Sequential, tenant-prefixed format: `INV-YYYYMM-XXXX` (e.g. `INV-202611-0042`).
2. **Organization Legal Details:** Registered legal name, address, GSTIN, PAN.
3. **Itemized Telephony Usage:** Total calls dispatched, connected calls, conversation seconds, billable minutes at ₹5.00/min.
4. **Itemized Support / Setup Service:** Separately identified line item (e.g., Quick Setup Support ₹500.00) if applicable.
5. **Tax Computation:** CGST 9% + SGST 9% (or IGST 18%) calculated on the combined pre-tax taxable subtotal.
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
