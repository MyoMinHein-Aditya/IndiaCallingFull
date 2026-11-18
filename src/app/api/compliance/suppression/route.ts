import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { complianceService } from '@/lib/services/complianceService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);

    const search = searchParams.get('search') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const result = await complianceService.listSuppression({
      organizationId: session.organizationId,
      search,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('List suppression error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to list suppression contacts' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json();

    const { phone, reason, source, notes } = body;
    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    const item = await complianceService.addToSuppressionList({
      organizationId: session.organizationId,
      phone,
      reason,
      source,
      notes,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message: 'Contact added to suppression list successfully',
      item,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Add suppression error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to add contact to suppression list' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);
    const phone = searchParams.get('phone');

    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    const removed = await complianceService.removeFromSuppressionList(
      session.organizationId,
      phone,
      session.userId
    );

    return NextResponse.json({
      success: true,
      message: removed
        ? 'Contact removed from suppression list'
        : 'Contact was not on the suppression list',
      removed,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Remove suppression error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to remove contact from suppression list' },
      { status: 500 }
    );
  }
}
