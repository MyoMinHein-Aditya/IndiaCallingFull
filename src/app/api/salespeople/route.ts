import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { salespersonService } from '@/lib/services/salespersonService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { searchParams } = new URL(request.url);
    const onlyActive = searchParams.get('active') === 'true';

    const salespeople = await salespersonService.listSalespeople(session.organizationId, onlyActive);

    return NextResponse.json({
      success: true,
      salespeople,
      total: salespeople.length,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/salespeople',
        method: 'GET',
        category: 'DATABASE',
        errorCode: 'FETCH_SALESPEOPLE_ERROR',
        message: error.message || 'Failed to fetch salespeople',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to fetch salespeople', correlationId },
      { status: statusCode }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.CAMPAIGN_UPDATE);
    const body = await request.json().catch(() => ({}));

    const { name, phone, email, isActive } = body;
    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Validation failed', message: 'Name and phone are required for a salesperson.' },
        { status: 400 }
      );
    }

    const salesperson = await salespersonService.createSalesperson({
      organizationId: session.organizationId,
      name,
      phone,
      email,
      isActive,
    });

    return NextResponse.json({
      success: true,
      salesperson,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/salespeople',
        method: 'POST',
        category: 'DATABASE',
        errorCode: 'CREATE_SALESPERSON_ERROR',
        message: error.message || 'Failed to create salesperson',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to create salesperson', correlationId },
      { status: statusCode }
    );
  }
}
