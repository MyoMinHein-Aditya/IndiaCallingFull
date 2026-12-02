import { db } from '../db/db';

export interface AuditLogInput {
  organizationId: string;
  userId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export class AuditService {
  async logAudit(input: AuditLogInput): Promise<void> {
    try {
      await db.query(
        `
      INSERT INTO public.audit_logs (
        organization_id,
        user_id,
        action,
        resource_type,
        resource_id,
        details,
        ip_address,
        user_agent
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `,
        [
          input.organizationId,
          input.userId || null,
          input.action,
          input.resourceType,
          input.resourceId || null,
          JSON.stringify(input.details || {}),
          input.ipAddress || null,
          input.userAgent || null,
        ]
      );
    } catch (err) {
      // Audit logging should never crash the primary business transaction, but should be logged to stderr
      console.error('Audit log write error:', err);
    }
  }

  async getAuditLogs(
    organizationId: string,
    limit: number = 50,
    offset: number = 0
  ) {
    const res = await db.query(
      `
    SELECT 
      a.id,
      a.organization_id,
      a.user_id,
      u.email AS user_email,
      u.full_name AS user_name,
      a.action,
      a.resource_type,
      a.resource_id,
      a.details,
      a.ip_address,
      a.created_at
    FROM public.audit_logs a
    LEFT JOIN public.users u ON u.id = a.user_id
    WHERE a.organization_id = $1
    ORDER BY a.created_at DESC
    LIMIT $2 OFFSET $3;
    `,
      [organizationId, limit, offset]
    );

    return res.rows;
  }
}

export const auditService = new AuditService();
