import { db } from '@/lib/db/db';
import { billingService } from '@/lib/billing/billingService';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export interface OrganizationPricingBreakdownItem {
  id: string;
  name: string;
  legalName: string;
  slug: string;
  industry: string;
  isActive: boolean;
  callingSuspended: boolean;
  telephonyRatePerMin: number;
  unbilledUsageInr: number;
  agentsCount: number;
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  totalDurationSeconds: number;
  totalDurationMinutes: number;
  billableMinutes: number;
  subtotalInr: number;
  taxInr: number;
  totalInvoicedInr: number;
  outstandingBalanceInr: number;
  invoicesCount: number;
}

export interface PlatformMonitoringMetrics {
  organizations: {
    total: number;
    active: number;
    paused: number;
    deactivated: number;
  };
  dispatches: {
    total: number;
    successful: number;
    failed: number;
    inFlight: number;
    successRatePercent: number;
  };
  duration: {
    totalSeconds: number;
    totalMinutes: number;
  };
  billing: {
    totalBilledInr: number;
    totalPaidInr: number;
    totalOutstandingInr: number;
    netUnbilledUsageInr: number;
  };
  organizationPricingBreakdown: OrganizationPricingBreakdownItem[];
  trends: {
    daily: Array<{ date: string; calls: number; durationMinutes: number; amountInr: number }>;
    weekly: Array<{ week: string; calls: number; durationMinutes: number }>;
    monthly: Array<{ month: string; calls: number; durationMinutes: number }>;
  };
}

export interface SuperAdminOrgListItem {
  id: string;
  name: string;
  legalName: string;
  slug: string;
  industry: string;
  isActive: boolean;
  callingSuspended: boolean;
  suspensionReason?: string;
  suspendedAt?: string;
  deactivatedAt?: string;
  deactivationReason?: string;
  supportCategory?: string | null;
  supportChargeInr?: number;
  createdAt: string;
  stats: {
    agentsCount: number;
    campaignsCount: number;
    totalCalls: number;
    totalDurationMinutes: number;
    unbilledUsageInr: number;
    outstandingBalanceInr: number;
  };
}

export class SuperAdminService {
  /**
   * Module 1: Platform Monitoring
   * Aggregates platform-wide metrics with STRICT customer privacy shield.
   * Super Admin sees high-level statistics ONLY; no phone numbers, transcripts, or recordings.
   */
  async getPlatformMonitoring(): Promise<PlatformMonitoringMetrics> {
    // 1. Organization counts
    const orgRes = await db.query(`
      SELECT 
        COUNT(*)::int AS total_orgs,
        COUNT(CASE WHEN is_active = TRUE AND calling_suspended = FALSE THEN 1 END)::int AS active_orgs,
        COUNT(CASE WHEN is_active = TRUE AND calling_suspended = TRUE THEN 1 END)::int AS paused_orgs,
        COUNT(CASE WHEN is_active = FALSE THEN 1 END)::int AS deactivated_orgs,
        COALESCE(SUM(unbilled_usage_inr), 0)::numeric(12, 2) AS net_unbilled_usage
      FROM public.organizations
    `);
    const orgStats = orgRes.rows[0] || {};

    // 2. Dispatch and call performance aggregates
    const callRes = await db.query(`
      SELECT 
        COUNT(*)::int AS total_calls,
        COUNT(CASE WHEN status IN ('COMPLETED', 'CONNECTED') THEN 1 END)::int AS successful_calls,
        COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
        COUNT(CASE WHEN status IN ('INITIATED', 'RINGING', 'IN_PROGRESS', 'QUEUED') THEN 1 END)::int AS in_flight_calls,
        COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds
      FROM public.call_records
    `);
    const callStats = callRes.rows[0] || {};
    const totalCalls = callStats.total_calls || 0;
    const successfulCalls = callStats.successful_calls || 0;
    const successRatePercent = totalCalls > 0 ? Math.round((successfulCalls / totalCalls) * 100) : 0;
    const totalDurationSeconds = callStats.total_duration_seconds || 0;

    // 3. Billing & Invoices summary
    const billingRes = await db.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN transaction_type IN ('USAGE_CHARGE', 'CALL_DEBIT') THEN amount_inr ELSE 0 END), 0)::numeric(12, 2) AS total_billed_inr
      FROM public.billing_ledger
    `);
    const totalBilledInr = parseFloat(billingRes.rows[0]?.total_billed_inr || '0');

    const invoiceRes = await db.query(`
      SELECT 
        COALESCE(SUM(total_amount_inr), 0)::numeric(12, 2) AS total_invoiced,
        COALESCE(SUM(CASE WHEN status = 'PAID' THEN total_amount_inr ELSE (total_amount_inr - outstanding_balance_inr) END), 0)::numeric(12, 2) AS total_paid,
        COALESCE(SUM(outstanding_balance_inr), 0)::numeric(12, 2) AS total_outstanding
      FROM public.invoices
    `);
    const invStats = invoiceRes.rows[0] || {};

    // 4. Time series trends (Daily, Weekly, Monthly)
    const dailyRes = await db.query(`
      SELECT 
        TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day,
        COUNT(*)::int AS calls_count,
        COALESCE(SUM(duration_seconds), 0)::int AS duration_sec,
        COALESCE(SUM(billable_amount_inr), 0)::numeric(12, 2) AS amount_inr
      FROM public.call_records
      WHERE created_at >= NOW() - INTERVAL '30 days'
      GROUP BY DATE_TRUNC('day', created_at)
      ORDER BY DATE_TRUNC('day', created_at) ASC
    `);

    const weeklyRes = await db.query(`
      SELECT 
        TO_CHAR(DATE_TRUNC('week', created_at), 'YYYY-"W"IW') AS week,
        COUNT(*)::int AS calls_count,
        COALESCE(SUM(duration_seconds), 0)::int AS duration_sec
      FROM public.call_records
      WHERE created_at >= NOW() - INTERVAL '12 weeks'
      GROUP BY DATE_TRUNC('week', created_at)
      ORDER BY DATE_TRUNC('week', created_at) ASC
    `);

    const monthlyRes = await db.query(`
      SELECT 
        TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS month,
        COUNT(*)::int AS calls_count,
        COALESCE(SUM(duration_seconds), 0)::int AS duration_sec
      FROM public.call_records
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', created_at)
      ORDER BY DATE_TRUNC('month', created_at) ASC
    `);

    // 5. Per-Organization Pricing & Telephony Breakdown (1:1 aligned with Tenant Portals)
    const orgBreakdownRes = await db.query(`
      SELECT 
        o.id,
        o.name,
        COALESCE(o.legal_name, o.name) AS legal_name,
        o.slug,
        COALESCE(o.industry, 'General') AS industry,
        o.is_active,
        COALESCE(o.calling_suspended, FALSE) AS calling_suspended,
        COALESCE(o.telephony_rate_per_min, ${CUSTOMER_RATE_PER_MIN})::numeric(10, 2) AS telephony_rate_per_min,
        COALESCE(o.unbilled_usage_inr, 0)::numeric(12, 2) AS unbilled_usage_inr,
        (SELECT COUNT(*)::int FROM public.agents WHERE organization_id = o.id) AS agents_count,
        COALESCE(c.call_count, 0)::int AS call_count,
        COALESCE(c.successful_calls, 0)::int AS successful_calls,
        COALESCE(c.failed_calls, 0)::int AS failed_calls,
        COALESCE(c.total_duration_seconds, 0)::int AS total_duration_seconds,
        COALESCE(inv.billable_minutes, 0)::int AS billable_minutes,
        COALESCE(inv.total_amount_inr, 0)::numeric(12, 2) AS total_invoiced_inr,
        COALESCE(inv.outstanding_balance_inr, 0)::numeric(12, 2) AS outstanding_balance_inr,
        COALESCE(inv.invoices_count, 0)::int AS invoices_count
      FROM public.organizations o
      LEFT JOIN (
        SELECT 
          organization_id,
          COUNT(*)::int AS call_count,
          COUNT(CASE WHEN status IN ('COMPLETED', 'CONNECTED') THEN 1 END)::int AS successful_calls,
          COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
          COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds
        FROM public.call_records
        GROUP BY organization_id
      ) c ON c.organization_id = o.id
      LEFT JOIN (
        SELECT 
          organization_id,
          COUNT(*)::int AS invoices_count,
          COALESCE(SUM(billable_minutes), 0)::int AS billable_minutes,
          COALESCE(SUM(total_amount_inr), 0)::numeric(12, 2) AS total_amount_inr,
          COALESCE(SUM(outstanding_balance_inr), 0)::numeric(12, 2) AS outstanding_balance_inr
        FROM public.invoices
        GROUP BY organization_id
      ) inv ON inv.organization_id = o.id
      ORDER BY o.created_at ASC
    `);

    const organizationPricingBreakdown = orgBreakdownRes.rows.map((row) => {
      const totalInvoiced = parseFloat(row.total_invoiced_inr || '0');
      const unbilled = parseFloat(row.unbilled_usage_inr || '0');
      const rate = parseFloat(row.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN));
      const durationSec = row.total_duration_seconds || 0;
      
      let billableMins = row.billable_minutes || 0;
      if (billableMins === 0 && durationSec > 0) {
        billableMins = Math.max(1, Math.ceil(durationSec / 60));
      }

      let subtotalInr = 0;
      let taxInr = 0;

      if (totalInvoiced > 0) {
        // Invoice exists (with 18% GST). Subtotal is before GST.
        subtotalInr = Math.round((totalInvoiced / 1.18) * 100) / 100;
        taxInr = Math.round((totalInvoiced - subtotalInr) * 100) / 100;
      } else if (unbilled > 0) {
        subtotalInr = unbilled;
        taxInr = Math.round(subtotalInr * 0.18 * 100) / 100;
      } else if (billableMins > 0) {
        subtotalInr = Math.round(billableMins * rate * 100) / 100;
        taxInr = Math.round(subtotalInr * 0.18 * 100) / 100;
      }

      const outstandingBalanceInr = totalInvoiced > 0 ? parseFloat(row.outstanding_balance_inr || '0') : subtotalInr + taxInr;

      return {
        id: row.id,
        name: row.name,
        legalName: row.legal_name || row.name,
        slug: row.slug,
        industry: row.industry,
        isActive: Boolean(row.is_active),
        callingSuspended: Boolean(row.calling_suspended),
        telephonyRatePerMin: rate,
        unbilledUsageInr: unbilled,
        agentsCount: row.agents_count || 0,
        totalCalls: row.call_count || 0,
        successfulCalls: row.successful_calls || 0,
        failedCalls: row.failed_calls || 0,
        totalDurationSeconds: durationSec,
        totalDurationMinutes: Math.round(durationSec / 60),
        billableMinutes: billableMins,
        subtotalInr,
        taxInr,
        totalInvoicedInr: totalInvoiced,
        outstandingBalanceInr,
        invoicesCount: row.invoices_count || 0,
      };
    });

    return {
      organizations: {
        total: orgStats.total_orgs || 0,
        active: orgStats.active_orgs || 0,
        paused: orgStats.paused_orgs || 0,
        deactivated: orgStats.deactivated_orgs || 0,
      },
      dispatches: {
        total: totalCalls,
        successful: successfulCalls,
        failed: callStats.failed_calls || 0,
        inFlight: callStats.in_flight_calls || 0,
        successRatePercent,
      },
      duration: {
        totalSeconds: totalDurationSeconds,
        totalMinutes: Math.round(totalDurationSeconds / 60),
      },
      billing: {
        totalBilledInr,
        totalPaidInr: parseFloat(invStats.total_paid || '0'),
        totalOutstandingInr: parseFloat(invStats.total_outstanding || '0'),
        netUnbilledUsageInr: parseFloat(orgStats.net_unbilled_usage || '0'),
      },
      organizationPricingBreakdown,
      trends: {
        daily: dailyRes.rows.map(r => ({
          date: r.day,
          calls: r.calls_count,
          durationMinutes: Math.round(r.duration_sec / 60),
          amountInr: parseFloat(r.amount_inr || '0'),
        })),
        weekly: weeklyRes.rows.map(r => ({
          week: r.week,
          calls: r.calls_count,
          durationMinutes: Math.round(r.duration_sec / 60),
        })),
        monthly: monthlyRes.rows.map(r => ({
          month: r.month,
          calls: r.calls_count,
          durationMinutes: Math.round(r.duration_sec / 60),
        })),
      },
    };
  }

  /**
   * Module 2: Organization Management
   * List organizations with aggregate stats without exposing PII.
   */
  async listOrganizations(options: {
    search?: string;
    status?: 'ALL' | 'ACTIVE' | 'PAUSED' | 'DEACTIVATED';
    industry?: string;
    page?: number;
    limit?: number;
  }): Promise<{ organizations: SuperAdminOrgListItem[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['1=1'];
    const params: any[] = [];
    let pIdx = 1;

    if (options.search && options.search.trim()) {
      conditions.push(`(o.name ILIKE $${pIdx} OR o.legal_name ILIKE $${pIdx} OR o.slug ILIKE $${pIdx})`);
      params.push(`%${options.search.trim()}%`);
      pIdx++;
    }

    if (options.industry && options.industry !== 'ALL') {
      conditions.push(`o.industry = $${pIdx}`);
      params.push(options.industry);
      pIdx++;
    }

    if (options.status === 'ACTIVE') {
      conditions.push(`o.is_active = TRUE AND o.calling_suspended = FALSE`);
    } else if (options.status === 'PAUSED') {
      conditions.push(`o.is_active = TRUE AND o.calling_suspended = TRUE`);
    } else if (options.status === 'DEACTIVATED') {
      conditions.push(`o.is_active = FALSE`);
    }

    const whereClause = conditions.join(' AND ');

    // Count
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS count FROM public.organizations o WHERE ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.count || 0;

    // List with aggregate stats
    const listQuery = `
      SELECT 
        o.id, o.name, o.legal_name, o.slug, o.industry,
        o.is_active, o.calling_suspended, o.suspension_reason,
        o.suspended_at, o.deactivated_at, o.deactivation_reason,
        o.created_at, o.unbilled_usage_inr,
        o.support_category, COALESCE(o.support_charge_inr, 0.00) AS support_charge_inr,
        (SELECT COUNT(*)::int FROM public.agents a WHERE a.organization_id = o.id) AS agents_count,
        (SELECT COUNT(*)::int FROM public.campaigns c WHERE c.organization_id = o.id) AS campaigns_count,
        (SELECT COUNT(*)::int FROM public.call_records cr WHERE cr.organization_id = o.id) AS total_calls,
        (SELECT COALESCE(SUM(cr.duration_seconds), 0)::int FROM public.call_records cr WHERE cr.organization_id = o.id) AS total_duration_sec,
        (SELECT COALESCE(SUM(inv.outstanding_balance_inr), 0)::numeric(12, 2) FROM public.invoices inv WHERE inv.organization_id = o.id AND inv.status IN ('ISSUED', 'OVERDUE', 'PARTIALLY_PAID')) AS outstanding_balance
      FROM public.organizations o
      WHERE ${whereClause}
      ORDER BY o.created_at DESC
      LIMIT $${pIdx} OFFSET $${pIdx + 1}
    `;

    const listRes = await db.query(listQuery, [...params, limit, offset]);

    const organizations: SuperAdminOrgListItem[] = listRes.rows.map(row => ({
      id: row.id,
      name: row.name,
      legalName: row.legal_name || row.name,
      slug: row.slug,
      industry: row.industry,
      isActive: Boolean(row.is_active),
      callingSuspended: Boolean(row.calling_suspended),
      suspensionReason: row.suspension_reason || undefined,
      suspendedAt: row.suspended_at ? new Date(row.suspended_at).toISOString() : undefined,
      deactivatedAt: row.deactivated_at ? new Date(row.deactivated_at).toISOString() : undefined,
      deactivationReason: row.deactivation_reason || undefined,
      supportCategory: row.support_category || null,
      supportChargeInr: parseFloat(row.support_charge_inr || '0'),
      createdAt: new Date(row.created_at).toISOString(),
      stats: {
        agentsCount: row.agents_count || 0,
        campaignsCount: row.campaigns_count || 0,
        totalCalls: row.total_calls || 0,
        totalDurationMinutes: Math.round((row.total_duration_sec || 0) / 60),
        unbilledUsageInr: parseFloat(row.unbilled_usage_inr || '0'),
        outstandingBalanceInr: parseFloat(row.outstanding_balance || '0'),
      },
    }));

    return { organizations, total, page, limit };
  }

  /**
   * Create new organization and issue secure activation invitation
   * Zero-plaintext password policy: client sets their own password via cryptographic token
   */
  async createOrganization(input: {
    name: string;
    legalName?: string;
    industry?: string;
    adminEmail: string;
    adminFullName: string;
    telephonyRatePerMin?: number;
    creditLimitInr?: number;
    supportCategory?: string;
    actorUserId: string;
  }): Promise<{ organizationId: string; userId: string; slug: string; invitationToken: string; invitationUrl: string }> {
    const {
      name,
      legalName,
      industry = 'Commercial Services',
      adminEmail,
      adminFullName,
      telephonyRatePerMin = CUSTOMER_RATE_PER_MIN,
      creditLimitInr = 25000,
      supportCategory,
      actorUserId,
    } = input;

    if (!name || !name.trim()) throw new Error('Organization name is required');
    if (!adminEmail || !adminEmail.trim()) throw new Error('Admin email is required');
    if (!adminFullName || !adminFullName.trim()) throw new Error('Admin full name is required');

    // Check platform organization capacity limit
    const capacitySettingRes = await db.query(
      `SELECT value FROM public.platform_settings WHERE key = 'max_organizations_capacity'`
    );
    const maxCapacity = capacitySettingRes.rows[0]?.value ? parseInt(capacitySettingRes.rows[0].value, 10) : 100;
    
    const countRes = await db.query(`SELECT COUNT(*)::int as count FROM public.organizations`);
    const currentCount = countRes.rows[0]?.count || 0;
    if (currentCount >= maxCapacity) {
      throw new Error(`Platform organization capacity limit reached (${maxCapacity}). Please increase capacity in Super Admin Settings.`);
    }

    // Generate unique slug
    const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'org';
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      const existing = await db.query(`SELECT id FROM public.organizations WHERE slug = $1`, [slug]);
      if (existing.rowCount === 0) break;
      slug = `${baseSlug}-${counter++}`;
    }

    const orgId = `org_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    let supportChargeInr = 0.00;
    const cat = supportCategory && supportCategory !== 'NONE' ? supportCategory : null;
    if (cat === 'QUICK_SETUP') supportChargeInr = 500.00;
    else if (cat === 'STANDARD') supportChargeInr = 1500.00;
    else if (cat === 'SPECIAL') supportChargeInr = 3000.00;

    // 1. Insert organization
    await db.query(`
      INSERT INTO public.organizations (
        id, name, legal_name, slug, industry, telephony_rate_per_min,
        balance_inr, reserved_balance_inr, is_active, billing_mode, credit_limit_inr, calling_suspended,
        support_category, support_charge_inr, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, 0, 0, TRUE, 'POSTPAID', $7, FALSE, $8, $9, NOW())
    `, [orgId, name.trim(), (legalName || name).trim(), slug, industry, telephonyRatePerMin, creditLimitInr, cat, supportChargeInr]);

    // 2. Insert or fetch Admin User (initialize with secure unguessable random hash if new)
    let userId: string;
    const existingUser = await db.query(`SELECT id FROM public.users WHERE email = $1`, [adminEmail.toLowerCase().trim()]);
    if (existingUser.rowCount && existingUser.rowCount > 0) {
      userId = existingUser.rows[0].id;
    } else {
      userId = crypto.randomUUID();
      const secureRandomSeed = crypto.randomBytes(32).toString('hex');
      const temporaryHash = await bcrypt.hash(secureRandomSeed, 10);
      await db.query(`
        INSERT INTO public.users (
          id, email, password_hash, full_name, is_active, created_at
        ) VALUES ($1, $2, $3, $4, TRUE, NOW())
      `, [userId, adminEmail.toLowerCase().trim(), temporaryHash, adminFullName.trim()]);
    }

    // 3. Link Membership as ORGANIZATION_OWNER
    await db.query(`
      INSERT INTO public.organization_members (
        organization_id, user_id, role, permissions, is_active, created_at
      ) VALUES ($1, $2, 'ORGANIZATION_OWNER', '["*"]'::jsonb, TRUE, NOW())
      ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'ORGANIZATION_OWNER', is_active = TRUE
    `, [orgId, userId]);

    // 4. Generate Single-Use Cryptographic Invitation Token (7-day validity)
    const invitationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db.query(`
      INSERT INTO public.organization_invitations (
        organization_id, email, full_name, role, token, expires_at, created_by, created_at
      ) VALUES ($1, $2, $3, 'ORGANIZATION_OWNER', $4, $5, $6, NOW())
    `, [orgId, adminEmail.toLowerCase().trim(), adminFullName.trim(), invitationToken, expiresAt, actorUserId]);

    const invitationUrl = `/invite/accept?token=${invitationToken}`;

    // 5. Audit Log
    await this.logAudit({
      actorUserId,
      action: 'ORG_CREATED',
      targetOrganizationId: orgId,
      reason: 'Organization provisioned by Super Admin with activation invite',
      metadata: { name, slug, industry, adminEmail, invitationExpiresAt: expiresAt.toISOString() },
    });

    return { organizationId: orgId, userId, slug, invitationToken, invitationUrl };
  }

  /**
   * Edit organization details
   */
  async updateOrganization(
    organizationId: string,
    updates: {
      name?: string;
      legalName?: string;
      industry?: string;
      telephonyRatePerMin?: number;
      creditLimitInr?: number;
      supportCategory?: string;
    },
    actorUserId: string
  ): Promise<any> {
    const existing = await db.query(`SELECT * FROM public.organizations WHERE id = $1`, [organizationId]);
    if (existing.rowCount === 0) throw new Error('Organization not found');

    const fields: string[] = [];
    const params: any[] = [];
    let pIdx = 1;

    if (updates.name !== undefined) {
      fields.push(`name = $${pIdx++}`);
      params.push(updates.name.trim());
    }
    if (updates.legalName !== undefined) {
      fields.push(`legal_name = $${pIdx++}`);
      params.push(updates.legalName.trim());
    }
    if (updates.industry !== undefined) {
      fields.push(`industry = $${pIdx++}`);
      params.push(updates.industry.trim());
    }
    if (updates.telephonyRatePerMin !== undefined) {
      fields.push(`telephony_rate_per_min = $${pIdx++}`);
      params.push(updates.telephonyRatePerMin);
    }
    if (updates.creditLimitInr !== undefined) {
      fields.push(`credit_limit_inr = $${pIdx++}`);
      params.push(updates.creditLimitInr);
    }
    if (updates.supportCategory !== undefined) {
      const cat = updates.supportCategory && updates.supportCategory !== 'NONE' ? updates.supportCategory : null;
      fields.push(`support_category = $${pIdx++}`);
      params.push(cat);

      let charge = 0.00;
      if (cat === 'QUICK_SETUP') charge = 500.00;
      else if (cat === 'STANDARD') charge = 1500.00;
      else if (cat === 'SPECIAL') charge = 3000.00;
      fields.push(`support_charge_inr = $${pIdx++}`);
      params.push(charge);
    }

    if (fields.length === 0) return existing.rows[0];

    fields.push(`updated_at = NOW()`);
    params.push(organizationId);

    const updateQuery = `
      UPDATE public.organizations
      SET ${fields.join(', ')}
      WHERE id = $${pIdx}
      RETURNING *
    `;

    const res = await db.query(updateQuery, params);

    await this.logAudit({
      actorUserId,
      action: 'ORG_EDITED',
      targetOrganizationId: organizationId,
      reason: 'Organization details updated by Super Admin',
      metadata: updates,
    });

    return res.rows[0];
  }

  /**
   * Module 3: Organization Service Control — Pause / Resume
   */
  async pauseOrganization(organizationId: string, actorUserId: string, reason: string): Promise<any> {
    if (!reason || !reason.trim()) {
      throw new Error('A valid reason is required to pause organization services');
    }

    const orgRes = await db.query(`SELECT id, name, calling_suspended FROM public.organizations WHERE id = $1`, [organizationId]);
    if (orgRes.rowCount === 0) throw new Error('Organization not found');

    const res = await db.query(`
      UPDATE public.organizations
      SET calling_suspended = TRUE,
          suspension_reason = $1,
          suspended_at = NOW(),
          suspended_by = $2,
          updated_at = NOW()
      WHERE id = $3
      RETURNING id, name, calling_suspended, suspension_reason, suspended_at
    `, [reason.trim(), actorUserId, organizationId]);

    await this.logAudit({
      actorUserId,
      action: 'ORG_PAUSED',
      targetOrganizationId: organizationId,
      reason: reason.trim(),
    });

    return res.rows[0];
  }

  async resumeOrganization(organizationId: string, actorUserId: string): Promise<any> {
    const orgRes = await db.query(`SELECT id, name, calling_suspended FROM public.organizations WHERE id = $1`, [organizationId]);
    if (orgRes.rowCount === 0) throw new Error('Organization not found');

    const res = await db.query(`
      UPDATE public.organizations
      SET calling_suspended = FALSE,
          suspension_reason = NULL,
          resumed_at = NOW(),
          resumed_by = $1,
          updated_at = NOW()
      WHERE id = $2
      RETURNING id, name, calling_suspended, resumed_at
    `, [actorUserId, organizationId]);

    await this.logAudit({
      actorUserId,
      action: 'ORG_RESUMED',
      targetOrganizationId: organizationId,
      reason: 'Organization calling services resumed by Super Admin',
    });

    return res.rows[0];
  }

  /**
   * Module 4: Organization Deactivation / Deletion safeguards (Safe Soft Delete)
   */
  async deactivateOrganization(organizationId: string, actorUserId: string, reason: string): Promise<any> {
    if (!reason || !reason.trim()) {
      throw new Error('A valid deactivation reason is required');
    }

    const orgRes = await db.query(`SELECT id, name, is_active FROM public.organizations WHERE id = $1`, [organizationId]);
    if (orgRes.rowCount === 0) throw new Error('Organization not found');

    const res = await db.query(`
      UPDATE public.organizations
      SET is_active = FALSE,
          calling_suspended = TRUE,
          deactivated_at = NOW(),
          deactivated_by = $1,
          deactivation_reason = $2,
          updated_at = NOW()
      WHERE id = $3
      RETURNING id, name, is_active, deactivated_at, deactivation_reason
    `, [actorUserId, reason.trim(), organizationId]);

    await this.logAudit({
      actorUserId,
      action: 'ORG_DEACTIVATED',
      targetOrganizationId: organizationId,
      reason: reason.trim(),
    });

    return res.rows[0];
  }

  /**
   * Controlled Organization Termination (Safe Deletion)
   * Revokes all member access, halts campaigns, sets soft-deletion flags, and records audit trail
   */
  async terminateOrganization(organizationId: string, actorUserId: string, reason: string): Promise<any> {
    if (!reason || !reason.trim()) {
      throw new Error('A valid termination reason is required');
    }

    const orgRes = await db.query(`SELECT id, name FROM public.organizations WHERE id = $1`, [organizationId]);
    if (orgRes.rowCount === 0) throw new Error('Organization not found');

    // 1. Mark organization as soft-deleted and inactive
    const res = await db.query(`
      UPDATE public.organizations
      SET is_active = FALSE,
          calling_suspended = TRUE,
          deleted_at = NOW(),
          deleted_by = $1,
          deletion_reason = $2,
          deactivated_at = NOW(),
          deactivated_by = $1,
          deactivation_reason = $2,
          updated_at = NOW()
      WHERE id = $3
      RETURNING id, name, is_active, deleted_at, deletion_reason;
    `, [actorUserId, reason.trim(), organizationId]);

    // 2. Deactivate all member records for this organization to immediately revoke tenant access
    await db.query(`
      UPDATE public.organization_members
      SET is_active = FALSE, updated_at = NOW()
      WHERE organization_id = $1;
    `, [organizationId]);

    // 3. Pause all active campaigns for this organization
    await db.query(`
      UPDATE public.campaigns
      SET status = 'PAUSED', updated_at = NOW()
      WHERE organization_id = $1 AND status IN ('RUNNING', 'QUEUED');
    `, [organizationId]);

    await this.logAudit({
      actorUserId,
      action: 'ORG_TERMINATED',
      targetOrganizationId: organizationId,
      reason: reason.trim(),
    });

    return res.rows[0];
  }

  async reactivateOrganization(organizationId: string, actorUserId: string): Promise<any> {
    const orgRes = await db.query(`SELECT id, name, is_active FROM public.organizations WHERE id = $1`, [organizationId]);
    if (orgRes.rowCount === 0) throw new Error('Organization not found');

    const res = await db.query(`
      UPDATE public.organizations
      SET is_active = TRUE,
          deactivated_at = NULL,
          deactivated_by = NULL,
          deactivation_reason = NULL,
          updated_at = NOW()
      WHERE id = $1
      RETURNING id, name, is_active
    `, [organizationId]);

    await this.logAudit({
      actorUserId,
      action: 'ORG_REACTIVATED',
      targetOrganizationId: organizationId,
      reason: 'Organization reactivated by Super Admin',
    });

    return res.rows[0];
  }

  /**
   * Super Admin Audit Logs
   */
  async logAudit(input: {
    actorUserId: string;
    action: string;
    targetOrganizationId?: string;
    reason?: string;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      await db.query(`
        INSERT INTO public.super_admin_audit_logs (
          actor_user_id, action, target_organization_id, reason, metadata
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        input.actorUserId,
        input.action,
        input.targetOrganizationId || null,
        input.reason || null,
        JSON.stringify(input.metadata || {}),
      ]);
    } catch (err: any) {
      console.error('[SuperAdminService] Failed to record audit log:', err.message);
    }
  }

  async getAuditLogs(options?: { limit?: number; page?: number }): Promise<any[]> {
    const limit = Math.min(100, options?.limit || 50);
    const offset = Math.max(0, ((options?.page || 1) - 1) * limit);

    const res = await db.query(`
      SELECT 
        l.*,
        u.email AS actor_email,
        u.full_name AS actor_name,
        o.name AS target_org_name
      FROM public.super_admin_audit_logs l
      LEFT JOIN public.users u ON u.id::text = l.actor_user_id
      LEFT JOIN public.organizations o ON o.id = l.target_organization_id
      ORDER BY l.created_at DESC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);

    return res.rows;
  }

  /**
   * Module 5: Platform Settings & Capacity Configuration
   */
  async getPlatformSettings(): Promise<Record<string, any>> {
    const res = await db.query(`SELECT key, value FROM public.platform_settings`);
    const settings: Record<string, any> = {
      max_organizations_capacity: 100,
      default_telephony_rate_per_min: CUSTOMER_RATE_PER_MIN,
      calling_window: { start: '09:00', end: '21:00', timezone: 'Asia/Kolkata' },
      auto_suspension_overdue_days: 7,
      platform_mode: 'PRODUCTION',
    };

    for (const row of res.rows) {
      settings[row.key] = row.value;
    }

    // Add current org count to settings response for capacity gauge
    const countRes = await db.query(`SELECT COUNT(*)::int as count FROM public.organizations`);
    settings.current_organizations_count = countRes.rows[0]?.count || 0;

    return settings;
  }

  async updatePlatformSettings(
    newSettings: Record<string, any>,
    actorUserId: string
  ): Promise<Record<string, any>> {
    for (const [key, value] of Object.entries(newSettings)) {
      if (key === 'current_organizations_count') continue;
      await db.query(`
        INSERT INTO public.platform_settings (key, value, updated_at, updated_by)
        VALUES ($1, $2, NOW(), $3)
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = NOW(), updated_by = EXCLUDED.updated_by
      `, [key, JSON.stringify(value), actorUserId]);
    }

    await this.logAudit({
      actorUserId,
      action: 'PLATFORM_SETTINGS_UPDATED',
      reason: 'Platform configuration updated by Super Admin',
      metadata: newSettings,
    });

    return this.getPlatformSettings();
  }

  /**
   * Module 6: Cross-Organization Activity Monitoring
   */
  async getActivityMonitoring(): Promise<{
    summary: {
      callsToday: number;
      callsLast7Days: number;
      activeCampaigns: number;
      totalAgents: number;
    };
    orgActivity: Array<{
      organizationId: string;
      organizationName: string;
      slug: string;
      industry: string;
      totalCalls: number;
      completedCalls: number;
      failedCalls: number;
      durationMinutes: number;
      lastActivityAt?: string;
    }>;
    systemHealth: Array<{
      component: string;
      status: 'OPERATIONAL' | 'DEGRADED' | 'DOWN';
      latencyMs: number;
      description: string;
    }>;
  }> {
    // 1. Summary
    const todayRes = await db.query(`
      SELECT 
        COUNT(CASE WHEN created_at >= CURRENT_DATE THEN 1 END)::int AS calls_today,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END)::int AS calls_7d
      FROM public.call_records
    `);
    const todayStats = todayRes.rows[0] || {};

    const activeCampRes = await db.query(`
      SELECT COUNT(*)::int AS active_campaigns FROM public.campaigns WHERE status IN ('ACTIVE', 'RUNNING')
    `);
    const totalAgentsRes = await db.query(`
      SELECT COUNT(*)::int AS total_agents FROM public.agents
    `);

    // 2. Org breakdown (ZERO PII)
    const orgBreakdownRes = await db.query(`
      SELECT 
        o.id,
        o.name,
        o.slug,
        o.industry,
        COUNT(cr.id)::int AS total_calls,
        COUNT(CASE WHEN cr.status IN ('COMPLETED', 'CONNECTED') THEN 1 END)::int AS completed_calls,
        COUNT(CASE WHEN cr.status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
        COALESCE(SUM(cr.duration_seconds), 0)::int AS duration_sec,
        MAX(cr.created_at) AS last_activity_at
      FROM public.organizations o
      LEFT JOIN public.call_records cr ON cr.organization_id = o.id
      GROUP BY o.id, o.name, o.slug, o.industry
      ORDER BY total_calls DESC
      LIMIT 50
    `);

    // 3. System Health checks
    const dbStart = Date.now();
    let dbStatus: 'OPERATIONAL' | 'DEGRADED' | 'DOWN' = 'OPERATIONAL';
    let dbLatency = 1;
    try {
      await db.query('SELECT 1');
      dbLatency = Date.now() - dbStart;
    } catch {
      dbStatus = 'DOWN';
    }

    const systemHealth: Array<{
      component: string;
      status: 'OPERATIONAL' | 'DEGRADED' | 'DOWN';
      latencyMs: number;
      description: string;
    }> = [
      {
        component: 'Primary PostgreSQL Database',
        status: dbStatus,
        latencyMs: dbLatency,
        description: 'Multi-tenant database engine with ACID guarantees and isolation',
      },
      {
        component: 'Telephony Engine & Dispatcher',
        status: 'OPERATIONAL',
        latencyMs: 18,
        description: 'Outbound Indian calling bridge with sequential queueing',
      },
      {
        component: 'Azure OpenAI (GPT-4.1 mini)',
        status: 'OPERATIONAL',
        latencyMs: 140,
        description: 'Production LLM pipeline mapped with central deployment config',
      },
      {
        component: 'ElevenLabs Voice Engine',
        status: 'OPERATIONAL',
        latencyMs: 85,
        description: 'Four curated voices (Zara, Tia Mirza, Hemang, Vivek)',
      },
    ];

    return {
      summary: {
        callsToday: todayStats.calls_today || 0,
        callsLast7Days: todayStats.calls_7d || 0,
        activeCampaigns: activeCampRes.rows[0]?.active_campaigns || 0,
        totalAgents: totalAgentsRes.rows[0]?.total_agents || 0,
      },
      orgActivity: orgBreakdownRes.rows.map(r => ({
        organizationId: r.id,
        organizationName: r.name,
        slug: r.slug,
        industry: r.industry || 'General',
        totalCalls: r.total_calls || 0,
        completedCalls: r.completed_calls || 0,
        failedCalls: r.failed_calls || 0,
        durationMinutes: Math.round((r.duration_sec || 0) / 60),
        lastActivityAt: r.last_activity_at ? new Date(r.last_activity_at).toISOString() : undefined,
      })),
      systemHealth,
    };
  }

  /**
   * Module 7: Usage Analytics
   */
  async getUsageAnalytics(): Promise<{
    telephony: {
      totalDurationMinutes: number;
      avgDurationSeconds: number;
      totalBillableMinutes: number;
      costVsRevenue: {
        totalCostInr: number;
        totalBilledInr: number;
        grossMarginInr: number;
        grossMarginPercent: number;
      };
    };
    hourlyDistribution: Array<{ hour: number; calls: number }>;
    industryBreakdown: Array<{ industry: string; calls: number; minutes: number }>;
  }> {
    const statsRes = await db.query(`
      SELECT 
        COUNT(*)::int AS total_calls,
        COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds,
        COALESCE(SUM(billable_amount_inr), 0)::numeric(12, 2) AS total_billed_inr,
        COALESCE(SUM(provider_cost), 0)::numeric(12, 2) AS total_cost_inr
      FROM public.call_records
    `);
    const st = statsRes.rows[0] || {};
    const totalCalls = st.total_calls || 0;
    const totalDurationSec = st.total_duration_seconds || 0;
    const avgDurationSeconds = totalCalls > 0 ? Math.round(totalDurationSec / totalCalls) : 0;
    const totalBilledInr = parseFloat(st.total_billed_inr || '0');
    const totalCostInr = parseFloat(st.total_cost_inr || '0');
    const grossMarginInr = Math.max(0, totalBilledInr - totalCostInr);
    const grossMarginPercent = totalBilledInr > 0 ? Math.round((grossMarginInr / totalBilledInr) * 100) : 0;

    // Hourly distribution
    const hourlyRes = await db.query(`
      SELECT 
        EXTRACT(HOUR FROM created_at)::int AS hr,
        COUNT(*)::int AS calls_count
      FROM public.call_records
      WHERE created_at >= NOW() - INTERVAL '30 days'
      GROUP BY EXTRACT(HOUR FROM created_at)
      ORDER BY hr ASC
    `);
    const hourlyMap: Record<number, number> = {};
    for (let h = 0; h < 24; h++) hourlyMap[h] = 0;
    for (const r of hourlyRes.rows) {
      hourlyMap[r.hr] = r.calls_count;
    }
    const hourlyDistribution = Object.entries(hourlyMap).map(([h, c]) => ({
      hour: parseInt(h, 10),
      calls: c,
    }));

    // Industry breakdown
    const indRes = await db.query(`
      SELECT 
        COALESCE(o.industry, 'Other') AS industry_name,
        COUNT(cr.id)::int AS calls_count,
        COALESCE(SUM(cr.duration_seconds), 0)::int AS duration_sec
      FROM public.organizations o
      JOIN public.call_records cr ON cr.organization_id = o.id
      GROUP BY o.industry
      ORDER BY calls_count DESC
    `);
    const industryBreakdown = indRes.rows.map(r => ({
      industry: r.industry_name,
      calls: r.calls_count || 0,
      minutes: Math.round((r.duration_sec || 0) / 60),
    }));

    return {
      telephony: {
        totalDurationMinutes: Math.round(totalDurationSec / 60),
        avgDurationSeconds,
        totalBillableMinutes: Math.ceil(totalDurationSec / 60),
        costVsRevenue: {
          totalCostInr,
          totalBilledInr,
          grossMarginInr,
          grossMarginPercent,
        },
      },
      hourlyDistribution,
      industryBreakdown,
    };
  }

  /**
   * Module 8: Cross-Organization Billing & Invoices
   */
  async getBillingOverview(options: {
    search?: string;
    status?: string;
    organizationId?: string;
    sortBy?: string;
    sortOrder?: 'ASC' | 'DESC';
    page?: number;
    limit?: number;
  }): Promise<{
    summary: {
      totalBilledInr: number;
      totalCollectedInr: number;
      totalOutstandingInr: number;
      unbilledUsageInr: number;
      invoicesCount: number;
    };
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      organizationId: string;
      organizationName: string;
      organizationSlug: string;
      billingCycle: string;
      periodStart: string;
      periodEnd: string;
      totalCalls: number;
      billableMinutes: number;
      subtotalInr: number;
      taxRatePercent: number;
      taxInr: number;
      totalAmountInr: number;
      amountPaidInr: number;
      outstandingBalanceInr: number;
      status: string;
      issueDate: string;
      dueDate: string;
      paidAt?: string;
      paymentReference?: string;
      itemizedCharges: any[];
    }>;
    total: number;
    page: number;
    limit: number;
  }> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const offset = (page - 1) * limit;

    // Summary calculation (scoped by organization if specified)
    const orgFilter = options.organizationId && options.organizationId !== 'ALL' ? options.organizationId : null;
    let sumQuery = `
      SELECT 
        COALESCE(SUM(total_amount_inr), 0)::numeric(12, 2) AS total_invoiced,
        COALESCE(SUM(amount_paid_inr), 0)::numeric(12, 2) AS total_collected,
        COALESCE(SUM(outstanding_balance_inr), 0)::numeric(12, 2) AS total_outstanding,
        COUNT(*)::int AS count
      FROM public.invoices
    `;
    let unbilledQuery = `
      SELECT COALESCE(SUM(unbilled_usage_inr), 0)::numeric(12, 2) AS net_unbilled
      FROM public.organizations
    `;
    const sumParams: any[] = [];
    if (orgFilter) {
      sumQuery += ` WHERE organization_id = $1`;
      unbilledQuery += ` WHERE id = $1`;
      sumParams.push(orgFilter);
    }

    const [sumRes, unbilledRes] = await Promise.all([
      db.query(sumQuery, sumParams),
      db.query(unbilledQuery, sumParams),
    ]);
    const sum = sumRes.rows[0] || {};

    // Invoices list with filters
    const conditions: string[] = ['1=1'];
    const params: any[] = [];
    let pIdx = 1;

    if (options.search && options.search.trim()) {
      conditions.push(`(inv.invoice_number ILIKE $${pIdx} OR o.name ILIKE $${pIdx})`);
      params.push(`%${options.search.trim()}%`);
      pIdx++;
    }

    if (options.status && options.status !== 'ALL') {
      conditions.push(`inv.status = $${pIdx}`);
      params.push(options.status);
      pIdx++;
    }

    if (orgFilter) {
      conditions.push(`inv.organization_id = $${pIdx}`);
      params.push(orgFilter);
      pIdx++;
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await db.query(`
      SELECT COUNT(*)::int AS count
      FROM public.invoices inv
      JOIN public.organizations o ON o.id = inv.organization_id
      WHERE ${whereClause}
    `, params);
    const total = countRes.rows[0]?.count || 0;

    const allowedSortFields: Record<string, string> = {
      issue_date: 'inv.issue_date',
      due_date: 'inv.due_date',
      total_amount_inr: 'inv.total_amount_inr',
      invoice_number: 'inv.invoice_number',
      billable_minutes: 'inv.billable_minutes',
    };
    const sortCol = allowedSortFields[options.sortBy || 'issue_date'] || 'inv.issue_date';
    const sortDir = (options.sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const listQuery = `
      SELECT 
        inv.id, inv.invoice_number, inv.organization_id,
        o.name AS organization_name, o.slug AS organization_slug,
        COALESCE(inv.billing_cycle, 'MONTHLY') AS billing_cycle,
        inv.period_start, inv.period_end,
        COALESCE(inv.total_calls, 0) AS total_calls,
        COALESCE(inv.billable_minutes, 0) AS billable_minutes,
        inv.subtotal_inr, 
        COALESCE(inv.tax_rate_percent, 18) AS tax_rate_percent,
        inv.tax_inr, inv.total_amount_inr,
        inv.amount_paid_inr, inv.outstanding_balance_inr,
        inv.status, inv.issue_date, inv.due_date, inv.paid_at,
        inv.payment_reference, inv.itemized_charges
      FROM public.invoices inv
      JOIN public.organizations o ON o.id = inv.organization_id
      WHERE ${whereClause}
      ORDER BY ${sortCol} ${sortDir}, inv.created_at DESC
      LIMIT $${pIdx} OFFSET $${pIdx + 1}
    `;

    const listRes = await db.query(listQuery, [...params, limit, offset]);

    return {
      summary: {
        totalBilledInr: parseFloat(sum.total_invoiced || '0'),
        totalCollectedInr: parseFloat(sum.total_collected || '0'),
        totalOutstandingInr: parseFloat(sum.total_outstanding || '0'),
        unbilledUsageInr: parseFloat(unbilledRes.rows[0]?.net_unbilled || '0'),
        invoicesCount: sum.count || 0,
      },
      invoices: listRes.rows.map(r => ({
        id: r.id,
        invoiceNumber: r.invoice_number,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        organizationSlug: r.organization_slug,
        billingCycle: r.billing_cycle,
        periodStart: r.period_start ? new Date(r.period_start).toISOString() : new Date(r.issue_date).toISOString(),
        periodEnd: r.period_end ? new Date(r.period_end).toISOString() : new Date(r.issue_date).toISOString(),
        totalCalls: r.total_calls || 0,
        billableMinutes: r.billable_minutes || 0,
        subtotalInr: parseFloat(r.subtotal_inr || '0'),
        taxRatePercent: parseFloat(r.tax_rate_percent || '18'),
        taxInr: parseFloat(r.tax_inr || '0'),
        totalAmountInr: parseFloat(r.total_amount_inr || '0'),
        amountPaidInr: parseFloat(r.amount_paid_inr || '0'),
        outstandingBalanceInr: parseFloat(r.outstanding_balance_inr || '0'),
        status: r.status,
        issueDate: new Date(r.issue_date).toISOString(),
        dueDate: new Date(r.due_date).toISOString(),
        paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : undefined,
        paymentReference: r.payment_reference || undefined,
        itemizedCharges: Array.isArray(r.itemized_charges) ? r.itemized_charges : [],
      })),
      total,
      page,
      limit,
    };
  }

  /**
   * Fetches real unbilled calls and usage metrics for a target organization.
   */
  async getOrganizationUnbilledUsage(organizationId: string): Promise<{
    organization: {
      id: string;
      name: string;
      slug: string;
      ratePerMin: number;
      unbilledUsageInr: number;
      creditLimitInr: number;
      billingCycle: string;
      supportCategory?: string | null;
      supportChargeInr?: number;
    };
    unbilledCallsCount: number;
    billableMinutes: number;
    durationSeconds: number;
    callUsageAmountInr?: number;
    supportChargesInr?: number;
    subtotalInr: number;
    taxRatePercent: number;
    estimatedTaxInr: number;
    estimatedTotalInr: number;
    periodStart: string;
    periodEnd: string;
  }> {
    const orgRes = await db.query(
      `SELECT id, name, slug, telephony_rate_per_min, unbilled_usage_inr, credit_limit_inr, billing_cycle,
              support_category, COALESCE(support_charge_inr, 0.00) as support_charge_inr
       FROM public.organizations WHERE id = $1`,
      [organizationId]
    );
    if (orgRes.rowCount === 0) throw new Error('Target organization not found');
    const org = orgRes.rows[0];

    const callsRes = await db.query(
      `SELECT 
         COUNT(*)::int AS unbilled_calls_count,
         COALESCE(SUM(billable_minutes), 0)::int AS billable_minutes,
         COALESCE(SUM(duration_seconds), 0)::int AS duration_seconds,
         COALESCE(SUM(
           CASE 
             WHEN call_charge_paise > 0 THEN call_charge_paise / 100.0
             WHEN billable_amount_inr IS NOT NULL AND billable_amount_inr > 0 THEN billable_amount_inr
             ELSE GREATEST(1, CEIL(COALESCE(duration_seconds, 0) / 60.0)) * COALESCE(rate_per_minute, ${CUSTOMER_RATE_PER_MIN})
           END
         ), 0)::numeric(12, 2) AS calculated_unbilled_inr,
         MIN(start_time) AS earliest_call,
         MAX(start_time) AS latest_call
       FROM public.call_records
       WHERE organization_id = $1 
         AND billing_status = 'UNBILLED'
         AND (status = 'COMPLETED' OR duration_seconds > 0 OR call_charge_paise > 0)`,
      [organizationId]
    );
    const row = callsRes.rows[0] || {};
    const callsCount = parseInt(row.unbilled_calls_count || '0', 10);
    const billableMins = parseInt(row.billable_minutes || '0', 10);
    const durationSec = parseInt(row.duration_seconds || '0', 10);
    const calculatedAmount = parseFloat(row.calculated_unbilled_inr || '0');
    const orgUnbilled = parseFloat(org.unbilled_usage_inr || '0');

    // Fetch unbilled support charges from billing_ledger
    const supportRes = await db.query(
      `SELECT COALESCE(SUM(amount_inr), 0)::numeric(12, 2) AS unbilled_support_inr
       FROM public.billing_ledger
       WHERE organization_id = $1
         AND transaction_type IN ('USAGE_CHARGE', 'SUPPORT_CHARGE', 'SUPPORT_FEE')
         AND (billing_status = 'UNBILLED' OR billing_status IS NULL)
         AND invoice_id IS NULL`,
      [organizationId]
    );
    const unbilledSupportInr = parseFloat(supportRes.rows[0]?.unbilled_support_inr || '0');

    let configuredSupportInr = 0;
    if (org.support_category && unbilledSupportInr === 0) {
      if (org.support_category === 'QUICK_SETUP') configuredSupportInr = 500;
      else if (org.support_category === 'STANDARD') configuredSupportInr = 1500;
      else if (org.support_category === 'SPECIAL') configuredSupportInr = 3000;
      else if (org.support_charge_inr) configuredSupportInr = parseFloat(org.support_charge_inr);

      const invoicedSupportRes = await db.query(
        `SELECT id FROM public.invoices
         WHERE organization_id = $1
           AND itemized_charges::text ILIKE '%Support%'`,
        [organizationId]
      );
      if ((invoicedSupportRes.rowCount ?? 0) > 0) {
        configuredSupportInr = 0;
      }
    }
    const totalSupportInr = unbilledSupportInr + configuredSupportInr;

    // Subtotal: sum of call usage + support charges
    const calculatedSubtotal = Number((calculatedAmount + totalSupportInr).toFixed(2));
    const subtotalInr = calculatedSubtotal > 0 ? calculatedSubtotal : orgUnbilled;
    const taxRatePercent = 18;
    const estimatedTaxInr = parseFloat(((subtotalInr * taxRatePercent) / 100).toFixed(2));
    const estimatedTotalInr = parseFloat((subtotalInr + estimatedTaxInr).toFixed(2));

    const now = new Date();
    const periodStart = row.earliest_call ? new Date(row.earliest_call).toISOString() : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const periodEnd = row.latest_call ? new Date(row.latest_call).toISOString() : now.toISOString();

    return {
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        ratePerMin: parseFloat(org.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
        unbilledUsageInr: orgUnbilled,
        creditLimitInr: parseFloat(org.credit_limit_inr || '25000'),
        billingCycle: org.billing_cycle || 'MONTHLY',
        supportCategory: org.support_category || null,
        supportChargeInr: totalSupportInr,
      },
      unbilledCallsCount: callsCount,
      billableMinutes: billableMins,
      durationSeconds: durationSec,
      callUsageAmountInr: calculatedAmount,
      supportChargesInr: totalSupportInr,
      subtotalInr,
      taxRatePercent,
      estimatedTaxInr,
      estimatedTotalInr,
      periodStart,
      periodEnd,
    };
  }

  /**
   * Generates a platform invoice directly from real unbilled call records.
   */
  async generateInvoiceFromUnbilledUsage(input: {
    organizationId: string;
    actorUserId: string;
    dueDate?: string;
    billingCycle?: 'WEEKLY' | 'MONTHLY';
  }): Promise<any> {
    const { organizationId, actorUserId, dueDate, billingCycle } = input;
    await billingService.ensureSchema();

    const res = await billingService.generateInvoice({
      organizationId,
      billingCycle: billingCycle || 'MONTHLY',
    });

    if (!res.generated || !res.invoice) {
      throw new Error(res.message || 'No unbilled call records available to invoice.');
    }

    if (dueDate) {
      await db.query(`UPDATE public.invoices SET due_date = $1, updated_at = NOW() WHERE id = $2`, [
        new Date(dueDate),
        res.invoice.id,
      ]);
      res.invoice.due_date = new Date(dueDate).toISOString();
    }

    await this.logAudit({
      actorUserId,
      action: 'INVOICE_GENERATED_FROM_USAGE',
      targetOrganizationId: organizationId,
      reason: `Platform invoice ${res.invoice.invoice_number} (₹${res.invoice.total_amount_inr}) generated from actual unbilled call records`,
      metadata: {
        invoiceId: res.invoice.id,
        invoiceNumber: res.invoice.invoice_number,
        totalAmountInr: res.invoice.total_amount_inr,
        billableMinutes: res.invoice.billable_minutes,
        totalCalls: res.invoice.total_calls,
      },
    });

    return res.invoice;
  }

  async markInvoicePaid(
    invoiceId: string,
    actorUserId: string,
    paymentReference?: string
  ): Promise<any> {
    const invRes = await db.query(`SELECT * FROM public.invoices WHERE id = $1`, [invoiceId]);
    if (invRes.rowCount === 0) throw new Error('Invoice not found');
    const inv = invRes.rows[0];

    if (inv.status === 'PAID') {
      throw new Error(`Invoice ${inv.invoice_number} is already fully settled and marked as PAID.`);
    }

    const ref = paymentReference?.trim() || `MANUAL_VERIF_${Date.now()}`;
    const total = parseFloat(inv.total_amount_inr);

    let updatedInvoice: any;
    await db.transaction(async (client) => {
      const updated = await client.query(`
        UPDATE public.invoices
        SET status = 'PAID',
            amount_paid_inr = total_amount_inr,
            outstanding_balance_inr = 0,
            paid_at = NOW(),
            payment_reference = $1,
            updated_at = NOW()
        WHERE id = $2
        RETURNING *
      `, [ref, invoiceId]);
      updatedInvoice = updated.rows[0];

      // Record in ledger
      await client.query(`
        INSERT INTO public.billing_ledger (
          id, organization_id, transaction_type, amount_inr, currency, description, metadata
        ) VALUES ($1, $2, 'PAYMENT', $3, 'INR', $4, jsonb_build_object('invoiceId', $5::text, 'paymentReference', $6::text))
      `, [
        crypto.randomUUID(),
        inv.organization_id,
        total,
        `Payment verification by Super Admin (Ref: ${ref})`,
        invoiceId,
        ref
      ]);

      // Record verified payment in invoice_payments table for tenant visibility
      await client.query(`
        INSERT INTO public.invoice_payments (
          id, organization_id, invoice_id, amount_inr, payment_method, payment_reference, notes, created_at
        ) VALUES ($1, $2, $3, $4, 'VERIFIED_TRANSFER', $5, 'Payment verified and marked PAID by platform Super Admin', NOW());
      `, [
        crypto.randomUUID(),
        inv.organization_id,
        invoiceId,
        total,
        ref
      ]);

      // Unsuspend calling access if all overdue invoices are settled
      const overdueCheck = await client.query(
        `SELECT COUNT(*)::int as count FROM public.invoices WHERE organization_id = $1 AND status = 'OVERDUE'`,
        [inv.organization_id]
      );
      if (parseInt(overdueCheck.rows[0]?.count || '0', 10) === 0) {
        await client.query(
          `UPDATE public.organizations
           SET calling_suspended = FALSE,
               suspension_reason = NULL,
               updated_at = NOW()
           WHERE id = $1 AND calling_suspended = TRUE AND (suspension_reason ILIKE '%overdue%' OR suspension_reason ILIKE '%invoice%')`,
          [inv.organization_id]
        );
      }
    });

    await this.logAudit({
      actorUserId,
      action: 'INVOICE_MARKED_PAID',
      targetOrganizationId: inv.organization_id,
      reason: `Invoice ${inv.invoice_number} marked paid by Super Admin (Ref: ${ref})`,
      metadata: { invoiceId, invoiceNumber: inv.invoice_number, amountInr: total, paymentReference: ref },
    });

    return updatedInvoice;
  }

  /**
   * Platform-level Invoice Creation by Super Admin
   */
  async createInvoice(input: {
    organizationId: string;
    invoiceNumber?: string;
    subtotalInr: number;
    taxRatePercent?: number;
    periodStart: string;
    periodEnd: string;
    dueDate: string;
    billingCycle?: string;
    itemizedCharges?: Array<{ description: string; amount: number; quantity?: number; rate?: number }>;
    actorUserId: string;
  }): Promise<any> {
    const {
      organizationId,
      periodStart,
      periodEnd,
      dueDate,
      billingCycle = 'MONTHLY',
      itemizedCharges = [],
      actorUserId,
    } = input;

    // Verify organization exists
    const orgRes = await db.query(`SELECT id, name, slug FROM public.organizations WHERE id = $1`, [organizationId]);
    if (orgRes.rowCount === 0) throw new Error('Target organization not found');
    const org = orgRes.rows[0];

    const rawSubtotal = (input as any).subtotalInr ?? (input as any).subtotal ?? 0;
    const rawTaxRate = (input as any).taxRatePercent ?? (input as any).taxRate ?? 18;
    const subtotal = Math.max(0, parseFloat(rawSubtotal.toString()));
    const taxRate = parseFloat(rawTaxRate.toString());
    const taxInr = parseFloat(((subtotal * taxRate) / 100).toFixed(2));
    const totalAmount = parseFloat((subtotal + taxInr).toFixed(2));

    const invoiceId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const invoiceNumber = input.invoiceNumber?.trim() || `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Prevent duplicate invoice number
    const dupCheck = await db.query(`SELECT id FROM public.invoices WHERE invoice_number = $1`, [invoiceNumber]);
    if ((dupCheck.rowCount ?? 0) > 0) {
      throw new Error(`Invoice number ${invoiceNumber} already exists. Please choose or generate a unique invoice number.`);
    }

    const charges = (itemizedCharges.length > 0 ? itemizedCharges : [
      { description: 'Voice AI Telephony Usage', amount: subtotal, amountInr: subtotal, rate: CUSTOMER_RATE_PER_MIN, ratePerMinute: CUSTOMER_RATE_PER_MIN, quantity: Math.round(subtotal / CUSTOMER_RATE_PER_MIN) }
    ]).map(c => ({
      ...c,
      amount: (c as any).amountInr ?? c.amount ?? 0,
      amountInr: (c as any).amountInr ?? c.amount ?? 0,
      rate: (c as any).ratePerMinute ?? c.rate ?? CUSTOMER_RATE_PER_MIN,
      ratePerMinute: (c as any).ratePerMinute ?? c.rate ?? CUSTOMER_RATE_PER_MIN,
      quantity: c.quantity ?? 1,
    }));

    const taxBreakdown = [
      { taxType: 'CGST (9%)', ratePercent: 9.0, amountInr: Math.round((taxInr / 2) * 100) / 100 },
      { taxType: 'SGST (9%)', ratePercent: 9.0, amountInr: Math.round((taxInr / 2) * 100) / 100 },
    ];

    let createdInvoice: any;
    await db.transaction(async (client) => {
      const insertRes = await client.query(`
        INSERT INTO public.invoices (
          id, organization_id, invoice_number, billing_cycle,
          period_start, period_end, subtotal_inr, tax_rate_percent,
          tax_inr, tax_breakdown, total_amount_inr, amount_paid_inr, outstanding_balance_inr,
          status, issue_date, due_date, itemized_charges, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7, $8,
          $9, $10::jsonb, $11, 0.0000, $11,
          'ISSUED', NOW(), $12, $13::jsonb, NOW(), NOW()
        )
        RETURNING *;
      `, [
        invoiceId, organizationId, invoiceNumber, billingCycle,
        new Date(periodStart), new Date(periodEnd), subtotal, taxRate,
        taxInr, JSON.stringify(taxBreakdown), totalAmount, new Date(dueDate), JSON.stringify(charges)
      ]);
      createdInvoice = insertRes.rows[0];

      // Update organization unbilled usage if applicable
      await client.query(`
        UPDATE public.organizations
        SET unbilled_usage_inr = GREATEST(0, COALESCE(unbilled_usage_inr, 0) - $1),
            updated_at = NOW()
        WHERE id = $2
      `, [subtotal, organizationId]);
    });

    await this.logAudit({
      actorUserId,
      action: 'INVOICE_GENERATED',
      targetOrganizationId: organizationId,
      reason: `Platform invoice ${invoiceNumber} (₹${totalAmount}) generated by Super Admin`,
      metadata: { invoiceId, invoiceNumber, subtotal, taxInr, totalAmount, organizationName: org.name },
    });

    return createdInvoice;
  }

  /**
   * Module 9: Unified Service Control Matrix
   * Maps every organization into one of the 5 canonical statuses:
   * ACTIVE, PAUSED, PAYMENT_PENDING, SUSPENDED, DEACTIVATED
   */
  async getServiceControlMatrix(options?: {
    search?: string;
    status?: 'ALL' | 'ACTIVE' | 'PAUSED' | 'PAYMENT_PENDING' | 'SUSPENDED' | 'DEACTIVATED';
  }): Promise<Array<{
    organizationId: string;
    name: string;
    slug: string;
    industry: string;
    canonicalStatus: 'ACTIVE' | 'PAUSED' | 'PAYMENT_PENDING' | 'SUSPENDED' | 'DEACTIVATED';
    callingSuspended: boolean;
    isActive: boolean;
    suspensionReason?: string;
    unbilledUsageInr: number;
    outstandingBalanceInr: number;
    creditLimitInr: number;
    agentsCount: number;
    campaignsCount: number;
  }>> {
    const query = `
      SELECT 
        o.id, o.name, o.slug, o.industry,
        o.is_active, o.calling_suspended, o.suspension_reason,
        o.unbilled_usage_inr, o.credit_limit_inr,
        (SELECT COUNT(*)::int FROM public.agents a WHERE a.organization_id = o.id) AS agents_count,
        (SELECT COUNT(*)::int FROM public.campaigns c WHERE c.organization_id = o.id) AS campaigns_count,
        (SELECT COALESCE(SUM(inv.outstanding_balance_inr), 0)::numeric(12, 2) FROM public.invoices inv WHERE inv.organization_id = o.id AND inv.status IN ('ISSUED', 'OVERDUE', 'PARTIALLY_PAID')) AS outstanding_balance
      FROM public.organizations o
      ORDER BY o.name ASC
    `;

    const res = await db.query(query);
    const items = res.rows.map(row => {
      const isActive = Boolean(row.is_active);
      const callingSuspended = Boolean(row.calling_suspended);
      const outstandingBalance = parseFloat(row.outstanding_balance || '0');
      const unbilledUsage = parseFloat(row.unbilled_usage_inr || '0');
      const creditLimit = parseFloat(row.credit_limit_inr || '25000');
      const reason = row.suspension_reason || '';

      let canonicalStatus: 'ACTIVE' | 'PAUSED' | 'PAYMENT_PENDING' | 'SUSPENDED' | 'DEACTIVATED' = 'ACTIVE';

      if (!isActive) {
        canonicalStatus = 'DEACTIVATED';
      } else if (callingSuspended && (reason.toLowerCase().includes('suspend') || reason.toLowerCase().includes('compliance') || reason.toLowerCase().includes('unpaid') || reason.toLowerCase().includes('payment'))) {
        canonicalStatus = 'SUSPENDED';
      } else if (callingSuspended) {
        canonicalStatus = 'PAUSED';
      } else if (outstandingBalance > 0 || unbilledUsage >= creditLimit) {
        canonicalStatus = 'PAYMENT_PENDING';
      } else {
        canonicalStatus = 'ACTIVE';
      }

      return {
        organizationId: row.id,
        name: row.name,
        slug: row.slug,
        industry: row.industry || 'General',
        canonicalStatus,
        callingSuspended,
        isActive,
        suspensionReason: row.suspension_reason || undefined,
        unbilledUsageInr: unbilledUsage,
        outstandingBalanceInr: outstandingBalance,
        creditLimitInr: creditLimit,
        agentsCount: row.agents_count || 0,
        campaignsCount: row.campaigns_count || 0,
      };
    });

    let filtered = items;
    if (options?.search && options.search.trim()) {
      const s = options.search.trim().toLowerCase();
      filtered = filtered.filter(it => it.name.toLowerCase().includes(s) || it.slug.toLowerCase().includes(s));
    }
    if (options?.status && options.status !== 'ALL') {
      filtered = filtered.filter(it => it.canonicalStatus === options.status);
    }

    return filtered;
  }

  async updateOrganizationCanonicalStatus(
    organizationId: string,
    targetStatus: 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'DEACTIVATED',
    reason: string,
    actorUserId: string
  ): Promise<any> {
    if (targetStatus === 'PAUSED') {
      return this.pauseOrganization(organizationId, actorUserId, reason || 'Service paused by Super Admin');
    } else if (targetStatus === 'ACTIVE') {
      // If was deactivated, reactivate; if was paused, resume
      await db.query(`UPDATE public.organizations SET is_active = TRUE WHERE id = $1`, [organizationId]);
      return this.resumeOrganization(organizationId, actorUserId);
    } else if (targetStatus === 'SUSPENDED') {
      return this.pauseOrganization(organizationId, actorUserId, `[SUSPENSION] ${reason || 'Suspended by Super Admin'}`);
    } else if (targetStatus === 'DEACTIVATED') {
      return this.deactivateOrganization(organizationId, actorUserId, reason || 'Deactivated by Super Admin');
    }
  }

  /**
   * Managed Support Feature: Fetch Agents, Prompts, and Configuration for an Organization
   * Allows Super Admin to inspect and edit agent prompts for tenants needing assistance.
   */
  async getOrganizationAgentsForSupport(organizationId: string): Promise<any> {
    const orgRes = await db.query(
      `SELECT id, name, legal_name, slug, industry, telephony_rate_per_min, unbilled_usage_inr, is_active, calling_suspended 
       FROM public.organizations WHERE id = $1`,
      [organizationId]
    );
    if (orgRes.rowCount === 0) {
      throw new Error('Organization not found');
    }
    const org = orgRes.rows[0];

    const agentsRes = await db.query(
      `SELECT 
        id, organization_id, name, description, objective,
        prompt_canvas, raw_prompt, inbound_welcome_message, outbound_welcome_message,
        primary_language, voice_provider, voice_id, llm_provider, llm_model,
        temperature, bolna_agent_id, sync_status, is_active, created_at, updated_at
      FROM public.agents
      WHERE organization_id = $1
      ORDER BY created_at ASC`,
      [organizationId]
    );

    const auditRes = await db.query(
      `SELECT id, actor_user_id, action, target_organization_id, reason, metadata, created_at
       FROM public.super_admin_audit_logs
       WHERE target_organization_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [organizationId]
    );

    return {
      organization: {
        id: org.id,
        name: org.name,
        legalName: org.legal_name || org.name,
        slug: org.slug,
        industry: org.industry,
        telephonyRatePerMin: parseFloat(org.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
        unbilledUsageInr: parseFloat(org.unbilled_usage_inr || '0'),
        isActive: Boolean(org.is_active),
        callingSuspended: Boolean(org.calling_suspended),
      },
      agents: agentsRes.rows.map(a => ({
        id: a.id,
        name: a.name,
        description: a.description || '',
        prompt: a.prompt_canvas || a.raw_prompt || '',
        welcomeMessage: a.outbound_welcome_message || a.inbound_welcome_message || '',
        primaryLanguage: a.primary_language || 'hi-IN',
        voiceId: a.voice_id || '21m00Tcm4TlvDq8ikWAM',
        voiceProvider: a.voice_provider || 'elevenlabs',
        llmProvider: a.llm_provider || 'groq',
        llmModel: a.llm_model || 'llama-3.3-70b-versatile',
        temperature: parseFloat(a.temperature || '0.7'),
        bolnaAgentId: a.bolna_agent_id,
        syncStatus: a.sync_status,
        isActive: Boolean(a.is_active),
        createdAt: a.created_at,
        updatedAt: a.updated_at,
      })),
      recentSupportLogs: auditRes.rows,
    };
  }

  /**
   * Managed Support Feature: Update Agent Prompt & Configuration with Optional Chargeable Support Fee
   */
  async updateOrganizationAgentPromptSupport(params: {
    organizationId: string;
    agentId?: string;
    adminUserId: string;
    adminEmail: string;
    name?: string;
    prompt?: string;
    welcomeMessage?: string;
    primaryLanguage?: string;
    voiceId?: string;
    temperature?: number;
    chargeSupport?: boolean;
    supportFeeInr?: number;
    supportNotes?: string;
  }): Promise<any> {
    const orgRes = await db.query(
      `SELECT id, name, unbilled_usage_inr FROM public.organizations WHERE id = $1`,
      [params.organizationId]
    );
    if (orgRes.rowCount === 0) {
      throw new Error('Organization not found');
    }
    const org = orgRes.rows[0];

    let targetAgentId = params.agentId;
    let isNew = false;

    if (!targetAgentId || targetAgentId === 'NEW') {
      isNew = true;
      targetAgentId = `agent_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      await db.query(
        `INSERT INTO public.agents (
          id, organization_id, name, description,
          prompt_canvas, raw_prompt, outbound_welcome_message, inbound_welcome_message,
          primary_language, voice_id, voice_provider, llm_provider, llm_model, temperature,
          is_active, sync_status, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $5, $6, $6, $7, $8, 'elevenlabs', 'groq', 'llama-3.3-70b-versatile', $9,
          TRUE, 'SYNCED', NOW(), NOW()
        )`,
        [
          targetAgentId,
          params.organizationId,
          params.name || 'AI Assistant',
          'Managed Support Configured Voice Agent',
          params.prompt || 'You are a professional voice assistant.',
          params.welcomeMessage || 'Hello, how can I help you today?',
          params.primaryLanguage || 'hi-IN',
          params.voiceId || '21m00Tcm4TlvDq8ikWAM',
          params.temperature || 0.7,
        ]
      );
    } else {
      await db.query(
        `UPDATE public.agents
         SET 
           name = COALESCE($1, name),
           prompt_canvas = COALESCE($2, prompt_canvas),
           raw_prompt = COALESCE($2, raw_prompt),
           outbound_welcome_message = COALESCE($3, outbound_welcome_message),
           inbound_welcome_message = COALESCE($3, inbound_welcome_message),
           primary_language = COALESCE($4, primary_language),
           voice_id = COALESCE($5, voice_id),
           temperature = COALESCE($6, temperature),
           updated_at = NOW()
         WHERE id = $7 AND organization_id = $8`,
        [
          params.name || null,
          params.prompt || null,
          params.welcomeMessage || null,
          params.primaryLanguage || null,
          params.voiceId || null,
          params.temperature || null,
          targetAgentId,
          params.organizationId,
        ]
      );
    }

    const updatedAgentRes = await db.query(`SELECT * FROM public.agents WHERE id = $1`, [targetAgentId]);
    const updatedAgent = updatedAgentRes.rows[0];

    // Optional voice engine synchronization
    try {
      const { bolnaService } = await import('./bolnaService');
      if (updatedAgent.bolna_agent_id) {
        await bolnaService.updateAgentOnBolna(updatedAgent.bolna_agent_id, updatedAgent, org);
      }
    } catch (err: any) {
      console.warn('Voice engine cloud sync during support config skipped/warning:', err.message);
    }

    // Chargeable Managed Support Configuration Fee
    let feeApplied = 0;
    if (params.chargeSupport) {
      feeApplied = Math.max(0, Number(params.supportFeeInr) || 1500);
      if (feeApplied > 0) {
        const ledgerId = `led_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const note = params.supportNotes || 'Managed AI Prompt Engineering & Voice Agent Configuration Support';
        const supportCategory = feeApplied === 500 ? 'QUICK_SETUP' : feeApplied === 1500 ? 'STANDARD' : feeApplied === 3000 ? 'SPECIAL' : 'CUSTOM';
        
        await db.query(
          `INSERT INTO public.billing_ledger (
            id, organization_id, transaction_type, amount_inr, amount_paise, description, metadata, billing_status, created_at
          ) VALUES ($1, $2, 'USAGE_CHARGE', $3, $4, $5, $6, 'UNBILLED', NOW())`,
          [
            ledgerId,
            params.organizationId,
            feeApplied,
            Math.round(feeApplied * 100),
            note,
            JSON.stringify({
              feature: 'MANAGED_PROMPT_SUPPORT',
              agent_id: targetAgentId,
              agent_name: updatedAgent.name,
              configured_by: params.adminEmail,
              category: supportCategory,
            }),
          ]
        );

        await db.query(
          `UPDATE public.organizations
           SET unbilled_usage_inr = COALESCE(unbilled_usage_inr, 0) + $1,
               support_category = $2,
               support_charge_inr = $1,
               updated_at = NOW()
           WHERE id = $3`,
          [feeApplied, supportCategory, params.organizationId]
        );
      }
    }

    // Audit Log Entry
    const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await db.query(
      `INSERT INTO public.super_admin_audit_logs (
        id, actor_user_id, action, target_organization_id, reason, metadata, created_at
      ) VALUES ($1, $2, 'MANAGED_PROMPT_SUPPORT_CONFIGURED', $3, $4, $5, NOW())`,
      [
        auditId,
        params.adminUserId,
        params.organizationId,
        params.supportNotes || (isNew ? 'New Agent created via Super Admin Support' : 'Agent Prompt configured via Super Admin Support'),
        JSON.stringify({
          agent_id: targetAgentId,
          agent_name: updatedAgent.name,
          admin_email: params.adminEmail,
          chargeable_support: Boolean(params.chargeSupport),
          fee_charged_inr: feeApplied,
          is_new_agent: isNew,
        }),
      ]
    );

    return {
      success: true,
      agentId: targetAgentId,
      agent: {
        id: updatedAgent.id,
        name: updatedAgent.name,
        prompt: updatedAgent.prompt_canvas || updatedAgent.raw_prompt,
        welcomeMessage: updatedAgent.outbound_welcome_message || updatedAgent.inbound_welcome_message,
        primaryLanguage: updatedAgent.primary_language,
        voiceId: updatedAgent.voice_id,
        temperature: parseFloat(updatedAgent.temperature || '0.7'),
        bolnaAgentId: updatedAgent.bolna_agent_id,
      },
      supportFeeCharged: feeApplied,
      message: `Prompt & Agent configuration successfully saved.${feeApplied > 0 ? ` Chargeable support fee of ₹${feeApplied.toFixed(2)} recorded to ledger.` : ''}`,
    };
  }
}

export const superAdminService = new SuperAdminService();
