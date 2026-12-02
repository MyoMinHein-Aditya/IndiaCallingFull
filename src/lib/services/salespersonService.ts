import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { cacheService } from '@/lib/redis/cache';

export interface Salesperson {
  id: string;
  organization_id: string;
  name: string;
  phone_e164: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  assigned_leads_count?: number;
  assigned_appointments_count?: number;
}

export interface CreateSalespersonInput {
  organizationId: string;
  name: string;
  phone: string;
  email?: string | null;
  isActive?: boolean;
}

export interface UpdateSalespersonInput {
  name?: string;
  phone?: string;
  email?: string | null;
  isActive?: boolean;
}

export interface SalespersonAssignment {
  id: string;
  organization_id: string;
  lead_id: string;
  salesperson_id: string | null;
  salesperson_name: string | null;
  salesperson_phone: string | null;
  assigned_by: string;
  status: string;
  notes: string | null;
  appointment_id: string | null;
  created_at: string;
}

export class SalespersonService {
  /**
   * List all salespeople for an organization with assigned lead & appointment counts
   */
  async listSalespeople(organizationId: string, onlyActive = false): Promise<Salesperson[]> {
    const cacheKey = cacheService.buildCacheKey(organizationId, 'salespeople', { onlyActive: String(onlyActive) });

    const result = await cacheService.getCachedOrFetch(
      cacheKey,
      async () => {
        let queryStr = `
          SELECT s.*,
            (SELECT COUNT(*)::int FROM public.leads l WHERE l.assigned_salesperson_id = s.id OR l.assigned_sales_rep = s.name) as assigned_leads_count,
            (SELECT COUNT(*)::int FROM public.appointments a WHERE a.salesperson_id = s.id::text OR a.sales_rep_id = s.id::text) as assigned_appointments_count
          FROM public.salespeople s
          WHERE s.organization_id = $1
        `;
        const params: any[] = [organizationId];

        if (onlyActive) {
          queryStr += ` AND s.is_active = TRUE`;
        }

        queryStr += ` ORDER BY s.name ASC`;

        const res = await db.query(queryStr, params);
        return res.rows;
      },
      { ttlSeconds: 30 }
    );

    return result.data;
  }

  /**
   * Get salesperson by ID
   */
  async getSalespersonById(id: string, organizationId: string): Promise<Salesperson | null> {
    const res = await db.query(
      `SELECT * FROM public.salespeople WHERE id = $1 AND organization_id = $2`,
      [id, organizationId]
    );
    return res.rows[0] || null;
  }

  /**
   * Create a new salesperson
   */
  async createSalesperson(input: CreateSalespersonInput): Promise<Salesperson> {
    if (!input.name || !input.name.trim()) {
      throw new Error('Salesperson name is required');
    }
    if (!input.phone || !input.phone.trim()) {
      throw new Error('Salesperson phone is required');
    }

    const normalizedPhone = telecomCompliance.normalizeIndiaPhone(input.phone);

    const res = await db.query(
      `INSERT INTO public.salespeople (
        organization_id, name, phone_e164, email, is_active
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *`,
      [
        input.organizationId,
        input.name.trim(),
        normalizedPhone,
        input.email ? input.email.trim().toLowerCase() : null,
        input.isActive !== false,
      ]
    );

    await cacheService.invalidateTenantCache(input.organizationId, 'salespeople');
    return res.rows[0];
  }

  /**
   * Update an existing salesperson
   */
  async updateSalesperson(
    id: string,
    organizationId: string,
    input: UpdateSalespersonInput
  ): Promise<Salesperson> {
    const existing = await this.getSalespersonById(id, organizationId);
    if (!existing) {
      throw new Error('Salesperson not found');
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (input.name !== undefined) {
      values.push(input.name.trim());
      updates.push(`name = $${values.length}`);
    }

    if (input.phone !== undefined) {
      const normalized = telecomCompliance.normalizeIndiaPhone(input.phone);
      values.push(normalized);
      updates.push(`phone_e164 = $${values.length}`);
    }

    if (input.email !== undefined) {
      values.push(input.email ? input.email.trim().toLowerCase() : null);
      updates.push(`email = $${values.length}`);
    }

    if (input.isActive !== undefined) {
      values.push(Boolean(input.isActive));
      updates.push(`is_active = $${values.length}`);
    }

    if (updates.length === 0) return existing;

    updates.push(`updated_at = NOW()`);
    values.push(id, organizationId);

    const res = await db.query(
      `UPDATE public.salespeople
       SET ${updates.join(', ')}
       WHERE id = $${values.length - 1} AND organization_id = $${values.length}
       RETURNING *`,
      values
    );

    await cacheService.invalidateTenantCache(organizationId, 'salespeople');
    return res.rows[0];
  }

  /**
   * Assign or reassign a salesperson to a lead with persistent handoff history
   */
  async assignLeadSalesperson(params: {
    leadId: string;
    organizationId: string;
    salespersonId?: string | null;
    notes?: string | null;
    actorUserId: string;
    actorName?: string;
  }): Promise<{ lead: any; assignment: SalespersonAssignment }> {
    const { leadId, organizationId, salespersonId, notes, actorUserId, actorName } = params;

    // Verify lead
    const leadRes = await db.query(
      `SELECT * FROM public.leads WHERE id = $1 AND organization_id = $2`,
      [leadId, organizationId]
    );
    if (leadRes.rowCount === 0) {
      throw new Error('Lead not found');
    }
    const currentLead = leadRes.rows[0];

    let repName: string | null = null;
    let repPhone: string | null = null;

    if (salespersonId) {
      const rep = await this.getSalespersonById(salespersonId, organizationId);
      if (!rep) {
        throw new Error('Salesperson not found in organization');
      }
      repName = rep.name;
      repPhone = rep.phone_e164;
    }

    const handoffStatus = salespersonId ? 'ASSIGNED' : 'UNASSIGNED';
    const handoffDate = salespersonId ? new Date().toISOString() : null;

    // 1. Update lead record
    const updateLeadRes = await db.query(
      `UPDATE public.leads
       SET assigned_salesperson_id = $1,
           assigned_sales_rep = $2,
           salesperson_phone = $3,
           handoff_status = $4,
           handoff_date = $5,
           handoff_notes = $6,
           updated_at = NOW()
       WHERE id = $7 AND organization_id = $8
       RETURNING *`,
      [
        salespersonId || null,
        repName,
        repPhone,
        handoffStatus,
        handoffDate,
        notes || null,
        leadId,
        organizationId,
      ]
    );

    // 2. Persist in immutable salesperson_assignments history log
    const assignLogRes = await db.query(
      `INSERT INTO public.salesperson_assignments (
        organization_id, lead_id, salesperson_id, salesperson_name,
        salesperson_phone, assigned_by, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        organizationId,
        leadId,
        salespersonId || null,
        repName,
        repPhone,
        actorName || actorUserId,
        handoffStatus,
        notes || (salespersonId ? `Assigned to ${repName}` : 'Unassigned'),
      ]
    );

    // 3. Record lead activity
    await db.query(
      `INSERT INTO public.lead_activities (
        lead_id, organization_id, activity_type, description, performed_by, metadata
      ) VALUES ($1, $2, 'SALESPERSON_ASSIGNED', $3, $4, $5)`,
      [
        leadId,
        organizationId,
        salespersonId ? `Salesperson assigned: ${repName} (${repPhone})` : `Lead unassigned from sales rep`,
        actorUserId,
        JSON.stringify({ salespersonId, repName, repPhone, notes }),
      ]
    ).catch(() => {});

    return {
      lead: updateLeadRes.rows[0],
      assignment: assignLogRes.rows[0],
    };
  }

  /**
   * Get assignment history for a lead
   */
  async getHandoffHistory(leadId: string, organizationId: string): Promise<SalespersonAssignment[]> {
    const res = await db.query(
      `SELECT * FROM public.salesperson_assignments
       WHERE lead_id = $1 AND organization_id = $2
       ORDER BY created_at DESC`,
      [leadId, organizationId]
    );
    return res.rows;
  }
}

export const salespersonService = new SalespersonService();
