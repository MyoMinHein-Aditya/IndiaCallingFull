import { db } from '@/lib/db/db';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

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
   * Create new organization and assign Organization Admin
   */
  async createOrganization(input: {
    name: string;
    legalName?: string;
    industry?: string;
    adminEmail: string;
    adminFullName: string;
    adminPassword?: string;
    telephonyRatePerMin?: number;
    creditLimitInr?: number;
    actorUserId: string;
  }): Promise<{ organizationId: string; userId: string; slug: string }> {
    const {
      name,
      legalName,
      industry = 'Commercial Services',
      adminEmail,
      adminFullName,
      adminPassword = 'TempPassword123!',
      telephonyRatePerMin = 3.50,
      creditLimitInr = 25000,
      actorUserId,
    } = input;

    if (!name || !name.trim()) throw new Error('Organization name is required');
    if (!adminEmail || !adminEmail.trim()) throw new Error('Admin email is required');
    if (!adminFullName || !adminFullName.trim()) throw new Error('Admin full name is required');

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

    // 1. Insert organization
    await db.query(`
      INSERT INTO public.organizations (
        id, name, legal_name, slug, industry, telephony_rate_per_min,
        balance_inr, reserved_balance_inr, is_active, billing_mode, credit_limit_inr, calling_suspended
      ) VALUES ($1, $2, $3, $4, $5, $6, 0, 0, TRUE, 'POSTPAID', $7, FALSE)
    `, [orgId, name.trim(), (legalName || name).trim(), slug, industry, telephonyRatePerMin, creditLimitInr]);

    // 2. Insert or fetch Admin User
    let userId: string;
    const existingUser = await db.query(`SELECT id FROM public.users WHERE email = $1`, [adminEmail.toLowerCase().trim()]);
    if (existingUser.rowCount && existingUser.rowCount > 0) {
      userId = existingUser.rows[0].id;
    } else {
      userId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      await db.query(`
        INSERT INTO public.users (
          id, email, password_hash, full_name, is_active
        ) VALUES ($1, $2, $3, $4, TRUE)
      `, [userId, adminEmail.toLowerCase().trim(), passwordHash, adminFullName.trim()]);
    }

    // 3. Link Membership as ORGANIZATION_OWNER
    await db.query(`
      INSERT INTO public.organization_members (
        organization_id, user_id, role, permissions, is_active
      ) VALUES ($1, $2, 'ORGANIZATION_OWNER', '["*"]'::jsonb, TRUE)
      ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'ORGANIZATION_OWNER', is_active = TRUE
    `, [orgId, userId]);

    // 4. Audit Log
    await this.logAudit({
      actorUserId,
      action: 'ORG_CREATED',
      targetOrganizationId: orgId,
      reason: 'Organization provisioned by Super Admin',
      metadata: { name, slug, industry, adminEmail },
    });

    return { organizationId: orgId, userId, slug };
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
}

export const superAdminService = new SuperAdminService();
