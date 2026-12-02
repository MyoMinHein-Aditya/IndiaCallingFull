/**
 * Helpers for actions only the platform operator (IndiaCalling super admins) may take,
 * either directly or while impersonating an organization.
 */
export interface PlatformCheckSession {
  role?: string;
  user?: { isSuperAdmin?: boolean } | null;
  impersonation?: { isImpersonating?: boolean } | null;
}

export class PlatformPolicy {
  isPlatformOperatorSession(session: PlatformCheckSession | null | undefined): boolean {
    if (!session) return false;
    if (session.impersonation?.isImpersonating) return true;
    if (session.user?.isSuperAdmin) return true;
    return session.role === 'SUPER_ADMIN';
  }

  /**
   * The TRAI calling-window bypass is never taken from an ordinary client request. It is honoured
   * only for platform super admins (directly or while impersonating) and every use is audit-logged.
   */
  async resolveCallingHoursBypass(params: {
    session: PlatformCheckSession & {
      organizationId: string;
      userId: string;
      impersonation?: { isImpersonating?: boolean; superAdminUserId?: string; superAdminEmail?: string } | null;
    };
    requested: unknown;
    resourceType: string;
    resourceId: string;
  }): Promise<boolean> {
    if (params.requested !== true) return false;
    if (!this.isPlatformOperatorSession(params.session)) return false;
    const { auditService } = await import('../services/auditService');
    await auditService.logAudit({
      organizationId: params.session.organizationId,
      userId: params.session.impersonation?.isImpersonating ? params.session.userId : null,
      action: 'CALLING_HOURS_BYPASS_USED',
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: {
        superAdminUserId: params.session.impersonation?.superAdminUserId || params.session.userId,
        superAdminEmail: params.session.impersonation?.superAdminEmail,
      },
    });
    return true;
  }
}

export const platformPolicy = new PlatformPolicy();
