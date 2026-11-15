import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { leadService } from '@/lib/services/leadService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    if (!body.content || !body.content.trim()) {
      return NextResponse.json(
        { error: 'Note content is required' },
        { status: 400 }
      );
    }

    const note = await leadService.addLeadNote(
      id,
      session.organizationId,
      body.content,
      session.userId
    );

    return NextResponse.json({
      success: true,
      note,
    });
  } catch (error: any) {
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to add note' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
