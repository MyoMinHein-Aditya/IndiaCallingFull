import bcrypt from 'bcryptjs';
import { db } from '../db/db';
import { UserRole, rolePolicy } from '../auth/rbac';
import { HttpError } from '../http/validation';
import { auditService } from './auditService';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export interface CreateOrganizationInput {
  name: string;
  slug: string;
  industry: string;
  legalName?: string;
  displayName?: string;
  logoUrl?: string;
  description?: string;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  address?: string;
  ownerUserId: string;
}

export interface UpdateOrganizationInput {
  organizationId: string;
  actorUserId: string;
  actorRole: UserRole;
  name?: string;
  displayName?: string;
  logoUrl?: string | null;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  address?: string | null;
  businessProfile?: Record<string, any>;
  // Legal name change attempt:
  legalName?: string;
  // Note: industry is explicitly excluded and immutable!
}

export class OrganizationService {
  async createOrganization(input: CreateOrganizationInput) {
    const orgId = `org_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    return await db.transaction(async (client) => {
      // 1. Insert organization
      const orgRes = await client.query(
        `
      INSERT INTO public.organizations (
        id,
        name,
        legal_name,
        slug,
        industry,
        display_name,
        description,
        contact_email,
        contact_phone,
        website,
        address,
        telephony_rate_per_min,
        balance_inr,
        reserved_balance_inr,
        is_active,
        business_profile
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, ${CUSTOMER_RATE_PER_MIN}, 0.00, 0.00, TRUE, '{}'::jsonb)
      RETURNING *;
      `,
        [
          orgId,
          input.name,
          input.legalName || input.name,
          input.slug.toLowerCase().trim(),
          input.industry, // Immutable business category
          input.displayName || input.name,
          input.description || '',
          input.contactEmail || '',
          input.contactPhone || '',
          input.website || '',
          input.address || '',
        ]
      );

      // 2. Assign creator as ORGANIZATION_OWNER
      await client.query(
        `
      INSERT INTO public.organization_members (
        organization_id,
        user_id,
        role,
        is_active
      ) VALUES ($1, $2, 'ORGANIZATION_OWNER', TRUE);
      `,
        [orgId, input.ownerUserId]
      );

      // 3. Log audit
      await client.query(
        `
      INSERT INTO public.audit_logs (
        organization_id,
        user_id,
        action,
        resource_type,
        resource_id,
        details
      ) VALUES ($1, $2, 'ORGANIZATION_CREATED', 'ORGANIZATION', $1, $3);
      `,
        [
          orgId,
          input.ownerUserId,
          JSON.stringify({
            name: input.name,
            slug: input.slug,
            industry: input.industry,
          }),
        ]
      );

      return orgRes.rows[0];
    });
  }

  async updateOrganizationProfile(input: UpdateOrganizationInput) {
    // Check if legal name change was requested
    if (input.legalName) {
      // Rule: Legal identity changes require a controlled owner-authorized process
      if (input.actorRole !== 'ORGANIZATION_OWNER') {
        throw new Error(
          'Forbidden: Only the ORGANIZATION_OWNER can modify the organization legal name.'
        );
      }
    }

    // Fetch current org to verify existence and check immutability
    const currentRes = await db.query(
      `SELECT * FROM public.organizations WHERE id = $1;`,
      [input.organizationId]
    );

    if (currentRes.rowCount === 0) {
      throw new Error('Organization not found.');
    }

    const current = currentRes.rows[0];

    const updatedName =
      input.name !== undefined
        ? input.name
        : (input.displayName !== undefined ? input.displayName : current.name);
    const updatedDisplayName =
      input.displayName !== undefined ? input.displayName : (input.name !== undefined ? input.name : current.display_name);
    const updatedDescription =
      input.description !== undefined ? input.description : current.description;
    const updatedContactEmail =
      input.contactEmail !== undefined ? input.contactEmail : current.contact_email;
    const updatedContactPhone =
      input.contactPhone !== undefined ? input.contactPhone : current.contact_phone;
    const updatedWebsite =
      input.website !== undefined ? input.website : current.website;
    const updatedAddress =
      input.address !== undefined ? input.address : current.address;
    const updatedLogoUrl =
      input.logoUrl !== undefined ? input.logoUrl : current.logo_url;
    const updatedLegalName =
      input.legalName !== undefined && input.actorRole === 'ORGANIZATION_OWNER'
        ? input.legalName
        : current.legal_name;
    const updatedBusinessProfile =
      input.businessProfile !== undefined
        ? JSON.stringify(input.businessProfile)
        : JSON.stringify(current.business_profile || {});

    const res = await db.query(
      `
    UPDATE public.organizations
    SET 
      name = $11,
      display_name = $2,
      description = $3,
      contact_email = $4,
      contact_phone = $5,
      website = $6,
      address = $7,
      legal_name = $8,
      business_profile = $9::jsonb,
      logo_url = $10,
      updated_at = timezone('utc', now())
    WHERE id = $1
    RETURNING *;
    `,
      [
        input.organizationId,
        updatedDisplayName,
        updatedDescription,
        updatedContactEmail,
        updatedContactPhone,
        updatedWebsite,
        updatedAddress,
        updatedLegalName,
        updatedBusinessProfile,
        updatedLogoUrl,
        updatedName,
      ]
    );

    await auditService.logAudit({
      organizationId: input.organizationId,
      userId: input.actorUserId,
      action: 'ORGANIZATION_UPDATED',
      resourceType: 'ORGANIZATION',
      resourceId: input.organizationId,
      details: {
        displayName: updatedDisplayName,
        hasLegalNameChange: !!input.legalName,
        hasLogoChange: input.logoUrl !== undefined,
      },
    });

    return res.rows[0];
  }

  async getOrganizationMembers(organizationId: string) {
    const res = await db.query(
      `
    SELECT 
      om.id AS member_id,
      om.organization_id,
      om.role,
      om.permissions,
      om.is_active,
      om.created_at,
      u.id AS user_id,
      u.email,
      u.full_name,
      u.phone
    FROM public.organization_members om
    JOIN public.users u ON u.id = om.user_id
    WHERE om.organization_id = $1
    ORDER BY om.created_at ASC;
    `,
      [organizationId]
    );

    return res.rows;
  }

  async updateMemberRole(
    organizationId: string,
    targetMemberId: string,
    newRole: UserRole,
    actorUserId: string,
    actorRole: UserRole
  ) {
    // Only OWNER and ADMIN can update roles. Only OWNER can assign OWNER or ADMIN.
    if (actorRole !== 'ORGANIZATION_OWNER' && actorRole !== 'ORGANIZATION_ADMIN') {
      throw new HttpError(403, 'Forbidden: Insufficient privileges to update member roles.');
    }

    if (rolePolicy.roleRank(newRole) === 0) {
      throw new HttpError(400, 'Invalid role.');
    }

    // Lookup target member (scoped to the caller's organization) to verify membership and identity
    const memberLookup = await db.query(
      `SELECT user_id, role, is_active FROM public.organization_members WHERE id = $1 AND organization_id = $2;`,
      [targetMemberId, organizationId]
    );

    if (memberLookup.rowCount === 0) {
      throw new HttpError(404, 'Member not found in organization.');
    }

    const targetMember = memberLookup.rows[0];

    // Rule: Users are strictly forbidden from modifying their own role or organization permissions
    if (targetMember.user_id === actorUserId) {
      throw new HttpError(403, 'Forbidden: You cannot modify your own role or organization permissions.');
    }

    // Rule: nobody can grant a role above their own
    if (rolePolicy.roleRank(newRole) > rolePolicy.roleRank(actorRole)) {
      throw new HttpError(403, 'Forbidden: You cannot assign a role higher than your own.');
    }

    // Rule: non-owners can only manage members ranked strictly below them
    if (actorRole !== 'ORGANIZATION_OWNER' && rolePolicy.roleRank(targetMember.role) >= rolePolicy.roleRank(actorRole)) {
      throw new HttpError(403, 'Forbidden: You can only change the role of members below your own role.');
    }

    // Rule: Non-owners cannot modify or demote an OWNER
    if (targetMember.role === 'ORGANIZATION_OWNER' && actorRole !== 'ORGANIZATION_OWNER') {
      throw new HttpError(403, 'Forbidden: Only the ORGANIZATION_OWNER can modify owner permissions.');
    }

    if (
      (newRole === 'ORGANIZATION_OWNER' || newRole === 'ORGANIZATION_ADMIN') &&
      actorRole !== 'ORGANIZATION_OWNER'
    ) {
      throw new HttpError(403, 'Forbidden: Only the ORGANIZATION_OWNER can promote to ADMIN or transfer OWNER.');
    }

    // Rule: the last active OWNER can never be demoted
    if (targetMember.role === 'ORGANIZATION_OWNER' && newRole !== 'ORGANIZATION_OWNER') {
      const owners = await db.query(
        `SELECT COUNT(*)::int AS count FROM public.organization_members
       WHERE organization_id = $1 AND role = 'ORGANIZATION_OWNER' AND is_active = TRUE;`,
        [organizationId]
      );
      if (Number(owners.rows[0]?.count || 0) <= 1) {
        throw new HttpError(409, 'The last organization owner cannot be demoted. Make another member an owner first.');
      }
    }

    const res = await db.query(
      `
    UPDATE public.organization_members
    SET role = $3, updated_at = timezone('utc', now())
    WHERE id = $1 AND organization_id = $2
    RETURNING *;
    `,
      [targetMemberId, organizationId, newRole]
    );

    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'MEMBER_ROLE_UPDATED',
      resourceType: 'ORGANIZATION_MEMBER',
      resourceId: targetMemberId,
      details: {
        targetUserId: targetMember.user_id,
        previousRole: targetMember.role,
        newRole,
      },
    });

    return res.rows[0];
  }

  /** Resolve a membership id from a user id, scoped to the organization (404 when not a member). */
  async getMembershipIdForUser(organizationId: string, userId: string): Promise<string> {
    const res = await db.query(
      `SELECT id FROM public.organization_members WHERE organization_id = $1 AND user_id::text = $2 LIMIT 1;`,
      [organizationId, userId]
    );
    if (!res.rowCount) {
      throw new HttpError(404, 'Member not found in organization.');
    }
    return String(res.rows[0].id);
  }

  /**
   * Remove a member from the organization (deletes the membership; the user account and the
   * records they created are kept). Guards: no self-removal, non-owners may only remove members
   * ranked below them, only owners remove owners, and the last active owner can never be removed.
   */
  async removeMember(params: {
    organizationId: string;
    targetUserId: string;
    actorUserId: string;
    actorRole: UserRole;
  }) {
    const { organizationId, targetUserId, actorUserId, actorRole } = params;

    if (actorRole !== 'ORGANIZATION_OWNER' && actorRole !== 'ORGANIZATION_ADMIN') {
      throw new HttpError(403, 'Forbidden: Insufficient privileges to remove members.');
    }

    const lookup = await db.query(
      `SELECT id, user_id, role FROM public.organization_members
     WHERE organization_id = $1 AND user_id::text = $2 LIMIT 1;`,
      [organizationId, targetUserId]
    );
    if (!lookup.rowCount) {
      throw new HttpError(404, 'Member not found in organization.');
    }
    const target = lookup.rows[0];

    if (String(target.user_id) === String(actorUserId)) {
      throw new HttpError(403, 'Forbidden: You cannot remove yourself from the organization.');
    }
    if (target.role === 'ORGANIZATION_OWNER' && actorRole !== 'ORGANIZATION_OWNER') {
      throw new HttpError(403, 'Forbidden: Only an organization owner can remove an owner.');
    }
    if (actorRole !== 'ORGANIZATION_OWNER' && rolePolicy.roleRank(target.role) >= rolePolicy.roleRank(actorRole)) {
      throw new HttpError(403, 'Forbidden: You can only remove members below your own role.');
    }
    if (target.role === 'ORGANIZATION_OWNER') {
      const owners = await db.query(
        `SELECT COUNT(*)::int AS count FROM public.organization_members
       WHERE organization_id = $1 AND role = 'ORGANIZATION_OWNER' AND is_active = TRUE;`,
        [organizationId]
      );
      if (Number(owners.rows[0]?.count || 0) <= 1) {
        throw new HttpError(409, 'The last organization owner cannot be removed.');
      }
    }

    await db.query(`DELETE FROM public.organization_members WHERE id = $1 AND organization_id = $2;`, [
      target.id,
      organizationId,
    ]);

    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'MEMBER_REMOVED',
      resourceType: 'ORGANIZATION_MEMBER',
      resourceId: String(target.id),
      details: { targetUserId: String(target.user_id), previousRole: target.role },
    });

    return { userId: String(target.user_id), role: target.role as UserRole };
  }

  async updateUserProfile(params: {
    userId: string;
    organizationId: string;
    fullName: string;
    phone?: string;
  }) {
    const cleanName = params.fullName?.trim();
    if (!cleanName || cleanName.length < 2) {
      throw new Error('Full name must be at least 2 characters long.');
    }

    const cleanPhone = params.phone ? params.phone.trim() : null;

    const res = await db.query(
      `
    UPDATE public.users
    SET 
      full_name = $1,
      phone = $2,
      updated_at = timezone('utc', now())
    WHERE id = $3
    RETURNING id, email, full_name, phone, is_active, created_at, updated_at;
    `,
      [cleanName, cleanPhone, params.userId]
    );

    if (res.rowCount === 0) {
      throw new Error('User not found.');
    }

    await auditService.logAudit({
      organizationId: params.organizationId,
      userId: params.userId,
      action: 'USER_PROFILE_UPDATED',
      resourceType: 'USER',
      resourceId: params.userId,
      details: {
        fullName: cleanName,
        phone: cleanPhone ? `${cleanPhone.slice(0, 3)}...` : null,
      },
    });

    return res.rows[0];
  }

  async changeUserPassword(params: {
    userId: string;
    organizationId: string;
    currentPassword: string;
    newPassword: string;
  }) {
    if (!params.currentPassword) {
      throw new Error('Current password is required.');
    }
    if (!params.newPassword || params.newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }
    if (params.currentPassword === params.newPassword) {
      throw new Error('New password must be different from current password.');
    }

    const userRes = await db.query(
      `SELECT id, password_hash FROM public.users WHERE id = $1;`,
      [params.userId]
    );

    if (userRes.rowCount === 0) {
      throw new Error('User not found.');
    }

    const user = userRes.rows[0];
    const isMatch = await bcrypt.compare(params.currentPassword, user.password_hash);
    if (!isMatch) {
      throw new Error('The current password provided is incorrect.');
    }

    const newHash = await bcrypt.hash(params.newPassword, 10);

    await db.query(
      `
    UPDATE public.users
    SET 
      password_hash = $1,
      updated_at = timezone('utc', now())
    WHERE id = $2;
    `,
      [newHash, params.userId]
    );

    await auditService.logAudit({
      organizationId: params.organizationId,
      userId: params.userId,
      action: 'USER_PASSWORD_CHANGED',
      resourceType: 'USER',
      resourceId: params.userId,
      details: {
        timestamp: new Date().toISOString(),
      },
    });

    return { success: true };
  }
}

export const organizationService = new OrganizationService();
