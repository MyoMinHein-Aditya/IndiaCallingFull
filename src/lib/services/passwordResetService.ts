/**
 * Admin-mediated password reset.
 *
 * There is no outbound email provider, so resets work like this:
 *  1. A user asks for a reset (POST /api/auth/password-reset/request). We always answer with the
 *     same generic message and, if the account exists, notify the owners/admins of the user's
 *     organization(s) in-app.
 *  2. An owner/admin creates a one-hour, single-use link for that member
 *     (POST /api/organization/members/[userId]/reset-link) and shares it with them directly.
 *  3. The member opens /reset-password?token=..., which verifies the token and sets a new password.
 *
 * Only the SHA-256 hash of a token is stored; the raw token exists only in the link.
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from '../db/db';
import { invalidateAuthCache } from '../auth/session';
import { rolePolicy } from '../auth/rbac';
import { HttpError } from '../http/validation';
import { auditService } from './auditService';
import { notificationService } from './notificationService';

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

// Mirrors the incremental migration in db.ts. Also run lazily here so a long-running process
// whose schema check already completed (e.g. a dev server started before this table existed)
// still gets the table on first use.
const PASSWORD_RESET_DDL = [
  `CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    organization_id VARCHAR(100) REFERENCES public.organizations(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_password_reset_tokens_token_hash ON public.password_reset_tokens(token_hash);`,
  `CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON public.password_reset_tokens(user_id);`,
];

const globalForReset = globalThis as unknown as { __pwResetTableReady?: Promise<void> };

// ---------------------------------------------------------------------------
// In-memory rate limiting for the public request endpoint
// ---------------------------------------------------------------------------
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_EMAIL = 3;
const MAX_PER_IP = 10;
const globalForRate = globalThis as unknown as { __pwResetRate?: Map<string, number[]> };
const rateBuckets: Map<string, number[]> = globalForRate.__pwResetRate || new Map();
globalForRate.__pwResetRate = rateBuckets;

export class PasswordResetService {
  private ensureResetTable(): Promise<void> {
    if (!globalForReset.__pwResetTableReady) {
      globalForReset.__pwResetTableReady = (async () => {
        for (const stmt of PASSWORD_RESET_DDL) {
          await db.query(stmt);
        }
      })().catch((err) => {
        globalForReset.__pwResetTableReady = undefined;
        throw err;
      });
    }
    return globalForReset.__pwResetTableReady;
  }

  hashResetToken(token: string): string {
    return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  }

  maskEmail(email: string): string {
    const [local, domain] = String(email || '').split('@');
    if (!domain) return '***';
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(3, local.length - visible.length))}@${domain}`;
  }

  private hit(key: string, max: number): boolean {
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
    if (recent.length >= max) {
      rateBuckets.set(key, recent);
      return false;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (!v.some((t) => now - t < RATE_WINDOW_MS)) rateBuckets.delete(k);
      }
    }
    return true;
  }

  /** Returns false when the caller is over the limit (the request is then silently dropped). */
  allowResetRequest(email: string, ip: string): boolean {
    const ipOk = this.hit(`ip:${ip}`, MAX_PER_IP);
    const emailOk = this.hit(`email:${email}`, MAX_PER_EMAIL);
    return ipOk && emailOk;
  }

  /**
   * Notify owners/admins of every organization the user belongs to. Never throws and never
   * reveals anything to the caller.
   */
  async notifyAdminsOfResetRequest(email: string): Promise<void> {
    try {
      const userRes = await db.query(
        `SELECT id, email, full_name FROM public.users WHERE email = $1 LIMIT 1;`,
        [email]
      );
      if (!userRes.rowCount) return;
      const user = userRes.rows[0];

      const adminsRes = await db.query(
        `SELECT DISTINCT admin_m.organization_id, admin_m.user_id AS admin_user_id
       FROM public.organization_members target_m
       JOIN public.organization_members admin_m
         ON admin_m.organization_id = target_m.organization_id
        AND admin_m.role IN ('ORGANIZATION_OWNER', 'ORGANIZATION_ADMIN')
        AND admin_m.is_active = TRUE
       WHERE target_m.user_id = $1;`,
        [user.id]
      );

      // One notification per admin per hour at most, even if the user keeps asking.
      const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
      for (const row of adminsRes.rows) {
        await notificationService
          .createNotification({
            organizationId: row.organization_id,
            userId: row.admin_user_id,
            category: 'SYSTEM',
            type: 'PASSWORD_RESET_REQUESTED',
            title: 'Password reset requested',
            message: `${user.full_name || user.email} (${user.email}) asked to reset their password. If you expected this, open Team and use "Copy reset link" to send them a one-hour link.`,
            priority: 'WARNING',
            link: '/dashboard/team',
            metadata: { targetUserId: user.id, targetEmail: user.email },
            idempotencyKey: `pwreset:${user.id}:${row.admin_user_id}:${hourBucket}`,
          })
          .catch(() => undefined);
      }
    } catch (err) {
      console.warn('[passwordReset] notify admins failed:', err instanceof Error ? err.message : err);
    }
  }

  /**
   * Create a one-hour, single-use reset link for a member of the caller's organization.
   */
  async createResetLink(params: {
    organizationId: string;
    targetUserId: string;
    actorUserId: string;
    actorRole: string;
    origin: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<{ url: string; expiresAt: string }> {
    await this.ensureResetTable();
    const { organizationId, targetUserId, actorUserId, actorRole, origin } = params;

    // Target must be a member of the caller's organization; otherwise it does not exist for them.
    const memberRes = await db.query(
      `SELECT om.role, u.id AS user_id, u.email
     FROM public.organization_members om
     JOIN public.users u ON u.id = om.user_id
     WHERE om.organization_id = $1 AND om.user_id::text = $2
     LIMIT 1;`,
      [organizationId, targetUserId]
    );
    if (!memberRes.rowCount) {
      throw new HttpError(404, 'Member not found in organization.');
    }
    const target = memberRes.rows[0];

    if (target.role === 'ORGANIZATION_OWNER' && actorRole !== 'ORGANIZATION_OWNER') {
      throw new HttpError(403, 'Only an organization owner can create a reset link for an owner.');
    }
    if (actorRole !== 'ORGANIZATION_OWNER' && rolePolicy.roleRank(target.role) > rolePolicy.roleRank(actorRole)) {
      throw new HttpError(403, 'You cannot create a reset link for a member above your role.');
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashResetToken(token);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await db.transaction(async (client) => {
      // Only the newest link is valid: retire any earlier unused ones for this user.
      await client.query(
        `UPDATE public.password_reset_tokens SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL;`,
        [target.user_id]
      );
      await client.query(
        `INSERT INTO public.password_reset_tokens (user_id, organization_id, token_hash, created_by, expires_at)
       VALUES ($1, $2, $3, $4, $5);`,
        [target.user_id, organizationId, tokenHash, actorUserId, expiresAt.toISOString()]
      );
    });

    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'PASSWORD_RESET_LINK_CREATED',
      resourceType: 'USER',
      resourceId: target.user_id,
      details: { targetEmail: this.maskEmail(target.email), expiresAt: expiresAt.toISOString() },
      ipAddress: params.ipAddress || null,
      userAgent: params.userAgent || null,
    });

    const base = origin.replace(/\/+$/, '');
    return {
      url: `${base}/reset-password?token=${encodeURIComponent(token)}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async verifyResetToken(
    token: string
  ): Promise<{ valid: boolean; email?: string; expiresAt?: string }> {
    await this.ensureResetTable();
    const res = await db.query(
      `SELECT t.expires_at, t.used_at, u.email
     FROM public.password_reset_tokens t
     JOIN public.users u ON u.id = t.user_id
     WHERE t.token_hash = $1
     LIMIT 1;`,
      [this.hashResetToken(token)]
    );
    if (!res.rowCount) return { valid: false };
    const row = res.rows[0];
    const expiresAt = new Date(row.expires_at);
    if (row.used_at || expiresAt.getTime() <= Date.now()) {
      return { valid: false };
    }
    return { valid: true, email: this.maskEmail(row.email), expiresAt: expiresAt.toISOString() };
  }

  async completePasswordReset(token: string, password: string): Promise<void> {
    await this.ensureResetTable();
    const tokenHash = this.hashResetToken(token);
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await db.transaction(async (client) => {
      // Atomically consume the token: a second use (or a concurrent one) finds nothing.
      const consumed = await client.query(
        `UPDATE public.password_reset_tokens
       SET used_at = NOW()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       RETURNING user_id, organization_id;`,
        [tokenHash]
      );
      if (!consumed.rowCount) {
        throw new HttpError(400, 'This reset link is invalid, expired or has already been used.');
      }
      const { user_id, organization_id } = consumed.rows[0];

      await client.query(
        `UPDATE public.users SET password_hash = $1, updated_at = NOW() WHERE id = $2;`,
        [passwordHash, user_id]
      );
      // Retire any other outstanding links for this user.
      await client.query(
        `UPDATE public.password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL;`,
        [user_id]
      );
      return { userId: String(user_id), organizationId: organization_id as string | null };
    });

    invalidateAuthCache(result.userId);

    if (result.organizationId) {
      await auditService.logAudit({
        organizationId: result.organizationId,
        userId: result.userId,
        action: 'PASSWORD_RESET_COMPLETED',
        resourceType: 'USER',
        resourceId: result.userId,
        details: { method: 'ADMIN_RESET_LINK' },
      });
    }
  }
}

export const passwordResetService = new PasswordResetService();
