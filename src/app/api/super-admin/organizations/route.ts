import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const { searchParams } = new URL(request.url);

    const search = searchParams.get('search') || undefined;
    const status = (searchParams.get('status') as any) || 'ALL';
    const industry = searchParams.get('industry') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const result = await superAdminService.listOrganizations({
      search,
      status,
      industry,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to list organizations' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdminSession(request);
    const body = await request.json().catch(() => ({}));

    const {
      name,
      legalName,
      industry,
      adminEmail,
      adminFullName,
      adminPassword,
      telephonyRatePerMin,
      creditLimitInr,
      supportCategory,
    } = body;

    if (!name || !adminEmail || !adminFullName) {
      return NextResponse.json(
        { error: 'name, adminEmail, and adminFullName are required' },
        { status: 400 }
      );
    }

    const result = await superAdminService.createOrganization({
      name,
      legalName,
      industry,
      adminEmail,
      adminFullName,
      telephonyRatePerMin: telephonyRatePerMin ? parseFloat(telephonyRatePerMin) : CUSTOMER_RATE_PER_MIN,
      creditLimitInr: creditLimitInr ? parseFloat(creditLimitInr) : 25000,
      supportCategory: supportCategory || undefined,
      actorUserId: session.userId,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to create organization' },
      { status }
    );
  }
}
