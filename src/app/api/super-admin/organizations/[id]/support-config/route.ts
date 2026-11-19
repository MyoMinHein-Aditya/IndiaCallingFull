import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdminSession(request);
    const { id: organizationId } = await params;

    const data = await superAdminService.getOrganizationAgentsForSupport(organizationId);
    return NextResponse.json(data);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch organization agents for support' },
      { status }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSuperAdminSession(request);
    const { id: organizationId } = await params;
    const body = await request.json().catch(() => ({}));

    const result = await superAdminService.updateOrganizationAgentPromptSupport({
      organizationId,
      agentId: body.agentId,
      adminUserId: session.userId,
      adminEmail: session.email,
      name: body.name,
      prompt: body.prompt,
      welcomeMessage: body.welcomeMessage,
      primaryLanguage: body.primaryLanguage,
      voiceId: body.voiceId,
      temperature: body.temperature ? parseFloat(body.temperature) : undefined,
      chargeSupport: Boolean(body.chargeSupport),
      supportFeeInr: body.supportFeeInr ? parseFloat(body.supportFeeInr) : undefined,
      supportNotes: body.supportNotes,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to apply support configuration' },
      { status }
    );
  }
}
