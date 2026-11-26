import { db } from '@/lib/db/db';

export interface MaintenanceStatus {
  enabled: boolean;
  message: string;
  estimatedEndTime: string | null;
  enabledAt: string | null;
  enabledBy: string | null;
}

const DEFAULT_MAINTENANCE_MESSAGE =
  "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly.";

let cachedStatus: { status: MaintenanceStatus; expiresAt: number } | null = null;
const STATUS_CACHE_TTL_MS = 15000; // 15 seconds in-memory TTL

export class MaintenanceService {
  async getStatus(): Promise<MaintenanceStatus> {
    const now = Date.now();
    if (cachedStatus && cachedStatus.expiresAt > now) {
      return cachedStatus.status;
    }

    try {
      const res = await db.query(
        `SELECT value FROM public.platform_settings WHERE key = 'maintenance_mode' LIMIT 1`
      );

      let status: MaintenanceStatus;
      if (res.rowCount === 0 || !res.rows[0]?.value) {
        status = {
          enabled: false,
          message: DEFAULT_MAINTENANCE_MESSAGE,
          estimatedEndTime: null,
          enabledAt: null,
          enabledBy: null,
        };
      } else {
        const val = res.rows[0].value;
        status = {
          enabled: Boolean(val.enabled),
          message: val.message || DEFAULT_MAINTENANCE_MESSAGE,
          estimatedEndTime: val.estimatedEndTime || val.estimated_end_time || null,
          enabledAt: val.enabledAt || val.enabled_at || null,
          enabledBy: val.enabledBy || val.enabled_by || null,
        };
      }

      cachedStatus = { status, expiresAt: now + STATUS_CACHE_TTL_MS };
      return status;
    } catch (err) {
      console.error('Error fetching maintenance status:', err);
      return {
        enabled: false,
        message: DEFAULT_MAINTENANCE_MESSAGE,
        estimatedEndTime: null,
        enabledAt: null,
        enabledBy: null,
      };
    }
  }

  async setStatus(input: {
    enabled: boolean;
    message?: string;
    estimatedEndTime?: string | null;
    actorUserId: string;
    actorEmail?: string;
  }): Promise<MaintenanceStatus> {
    const { enabled, message, estimatedEndTime, actorUserId, actorEmail } = input;

    const payload: MaintenanceStatus = {
      enabled: Boolean(enabled),
      message: message?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
      estimatedEndTime: estimatedEndTime || null,
      enabledAt: enabled ? new Date().toISOString() : null,
      enabledBy: enabled ? (actorEmail || actorUserId) : null,
    };

    // Immediately update local cache
    cachedStatus = { status: payload, expiresAt: Date.now() + STATUS_CACHE_TTL_MS };

    await db.query(
      `INSERT INTO public.platform_settings (key, value, updated_at, updated_by)
       VALUES ('maintenance_mode', $1::jsonb, NOW(), $2)
       ON CONFLICT (key) DO UPDATE
       SET value = $1::jsonb, updated_at = NOW(), updated_by = $2`,
      [JSON.stringify(payload), actorUserId]
    );

    // Audit log
    await db.query(
      `INSERT INTO public.super_admin_audit_logs (
        id, actor_user_id, action, target_organization_id, reason, metadata, created_at
      ) VALUES ($1, $2, $3, NULL, $4, $5::jsonb, NOW())`,
      [
        crypto.randomUUID(),
        actorUserId,
        enabled ? 'GLOBAL_MAINTENANCE_ENABLED' : 'GLOBAL_MAINTENANCE_DISABLED',
        enabled
          ? `Global maintenance mode activated by Super Admin (${actorEmail || actorUserId})`
          : `Global maintenance mode deactivated by Super Admin (${actorEmail || actorUserId})`,
        JSON.stringify(payload),
      ]
    );

    return payload;
  }
}

export const maintenanceService = new MaintenanceService();
