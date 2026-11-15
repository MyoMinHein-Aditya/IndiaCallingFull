import { query, withTransaction } from '../db/db';
import { UserRole } from '../auth/rbac';
import { logAudit } from './auditService';

export interface CreateOrganizationInput {
  name: string;
  slug: string;
  industry: string;
  legalName?: string;
  displayName?: string;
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
  displayName?: string;
  description?: string;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  address?: string;
  businessProfile?: Record<string, any>;
  // Legal name change attempt:
  legalName?: string;
  // Note: industry is explicitly excluded and immutable!
}

export async function createOrganization(input: CreateOrganizationInput) {
  const orgId = `org_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  return await withTransaction(async (client) => {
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
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 3.50, 0.00, 0.00, TRUE, '{}'::jsonb)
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

export async function updateOrganizationProfile(input: UpdateOrganizationInput) {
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
  const currentRes = await query(
    `SELECT * FROM public.organizations WHERE id = $1;`,
    [input.organizationId]
  );

  if (currentRes.rowCount === 0) {
    throw new Error('Organization not found.');
  }

  const current = currentRes.rows[0];

  const updatedDisplayName =
    input.displayName !== undefined ? input.displayName : current.display_name;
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
  const updatedLegalName =
    input.legalName !== undefined && input.actorRole === 'ORGANIZATION_OWNER'
      ? input.legalName
      : current.legal_name;
  const updatedBusinessProfile =
    input.businessProfile !== undefined
      ? JSON.stringify(input.businessProfile)
      : JSON.stringify(current.business_profile || {});

  const res = await query(
    `
    UPDATE public.organizations
    SET 
      display_name = $2,
      description = $3,
      contact_email = $4,
      contact_phone = $5,
      website = $6,
      address = $7,
      legal_name = $8,
      business_profile = $9::jsonb,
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
    ]
  );

  await logAudit({
    organizationId: input.organizationId,
    userId: input.actorUserId,
    action: 'ORGANIZATION_UPDATED',
    resourceType: 'ORGANIZATION',
    resourceId: input.organizationId,
    details: {
      displayName: updatedDisplayName,
      hasLegalNameChange: !!input.legalName,
    },
  });

  return res.rows[0];
}

export async function getOrganizationMembers(organizationId: string) {
  const res = await query(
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

export async function updateMemberRole(
  organizationId: string,
  targetMemberId: string,
  newRole: UserRole,
  actorUserId: string,
  actorRole: UserRole
) {
  // Only OWNER and ADMIN can update roles. Only OWNER can assign OWNER or ADMIN.
  if (actorRole !== 'ORGANIZATION_OWNER' && actorRole !== 'ORGANIZATION_ADMIN') {
    throw new Error('Forbidden: Insufficient privileges to update member roles.');
  }

  if (
    (newRole === 'ORGANIZATION_OWNER' || newRole === 'ORGANIZATION_ADMIN') &&
    actorRole !== 'ORGANIZATION_OWNER'
  ) {
    throw new Error('Forbidden: Only the ORGANIZATION_OWNER can promote to ADMIN or transfer OWNER.');
  }

  const res = await query(
    `
    UPDATE public.organization_members
    SET role = $3, updated_at = timezone('utc', now())
    WHERE id = $1 AND organization_id = $2
    RETURNING *;
    `,
    [targetMemberId, organizationId, newRole]
  );

  if (res.rowCount === 0) {
    throw new Error('Member not found in organization.');
  }

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'MEMBER_ROLE_UPDATED',
    resourceType: 'ORGANIZATION_MEMBER',
    resourceId: targetMemberId,
    details: { newRole },
  });

  return res.rows[0];
}
