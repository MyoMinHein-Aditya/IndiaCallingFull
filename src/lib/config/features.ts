/**
 * Server-side Feature Flags Configuration
 * Ensures experimental modules remain completely disabled in production unless explicitly enabled.
 */

export function isSuperAdminEnabled(): boolean {
  return process.env.ENABLE_SUPER_ADMIN === 'true';
}
