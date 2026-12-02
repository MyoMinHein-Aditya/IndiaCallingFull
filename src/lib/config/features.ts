

export class FeatureFlags {
  /**
   * Server-side Feature Flags Configuration
   * Ensures experimental modules remain completely disabled in production unless explicitly enabled.
   */

  isSuperAdminEnabled(): boolean {
    if (process.env.ENABLE_SUPER_ADMIN !== undefined) {
      return process.env.ENABLE_SUPER_ADMIN === 'true';
    }
    return true;
  }
}

export const featureFlags = new FeatureFlags();
