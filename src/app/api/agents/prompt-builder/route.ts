import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { promptBuilderService } from '@/lib/services/promptBuilderService';
import { auditService } from '@/lib/services/auditService';

export async function POST(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_CREATE);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const body = await req.json();
    const prompt = body.prompt;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json(
        { error: 'Prompt is required and must be non-empty text.' },
        { status: 400 }
      );
    }

    const config = promptBuilderService.buildAgentFromPrompt({
      prompt: prompt.trim(),
      organization: auth.organization,
      agentMode: body.agentMode,
    });

    // Audit the prompt builder generation event
    await auditService.logAudit({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      action: 'AGENT_PROMPT_BUILT',
      resourceType: 'AGENT',
      resourceId: 'builder_session',
      details: {
        agentName: config.name,
        industry: auth.organization.industry,
        promptLength: prompt.length,
        hasAppointmentIntent: config.appointmentIntent.enabled,
        hasHumanHandoff: config.humanHandoff.enabled,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Agent configuration successfully generated from natural-language prompt.',
      config,
    });
  } catch (error: any) {
    console.error('Error generating configuration from prompt:', error);
    return NextResponse.json(
      { error: 'Failed to process prompt', message: error.message },
      { status: 500 }
    );
  }
}
