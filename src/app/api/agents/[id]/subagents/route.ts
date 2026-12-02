import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { query } from '@/lib/db/db';
import { subAgentService } from '@/lib/services/subAgentService';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(req, PERMISSIONS.AGENT_VIEW);
    const { id: parentAgentId } = await params;

    const subAgents = await subAgentService.getSubAgentsForParent(parentAgentId, session.organizationId);

    return NextResponse.json({
      success: true,
      parentAgentId,
      subAgents,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || 500;
    return NextResponse.json({ error: err.message || 'Failed to list sub-agents' }, { status });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(req, PERMISSIONS.AGENT_CREATE);
    const { id: parentAgentId } = await params;
    const body = await req.json();

    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ error: 'Sub-agent name is required.' }, { status: 400 });
    }

    const result = await subAgentService.createSubAgent({
      organizationId: session.organizationId,
      parentAgentId,
      name: body.name.trim(),
      description: body.description,
      agentRole: body.agentRole || 'SPECIALIST',
      objective: body.objective,
      customPrompt: body.customPrompt,
      inboundWelcomeMessage: body.inboundWelcomeMessage,
      outboundWelcomeMessage: body.outboundWelcomeMessage,
      allowedTools: body.allowedTools || [],
      knowledgeDocumentIds: body.knowledgeDocumentIds || [],
      overrides: body.overrides || {},
    });

    return NextResponse.json({
      success: true,
      message: 'Sub-agent created successfully with inherited configuration.',
      subAgent: result.subAgent,
      syncStatus: result.syncStatus,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || 500;
    return NextResponse.json({ error: err.message || 'Failed to create sub-agent' }, { status });
  }
}
