import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { projectService } from '@/lib/services/projectService';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(req, PERMISSIONS.CAMPAIGN_VIEW);
    const { id } = await params;
    const project = await projectService.getProjectById(id, session.organizationId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, project });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || (/not found/i.test(err?.message || '') ? 404 : 500);
    if (status === 500) console.error('[projects] error:', err);
    return NextResponse.json({ error: status === 500 ? 'Something went wrong. Please try again.' : err.message || 'Failed to fetch project' }, { status });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(req, PERMISSIONS.CAMPAIGN_UPDATE);
    const { id } = await params;
    const body = await req.json();

    const updated = await projectService.updateProject(id, session.organizationId, {
      name: body.name,
      description: body.description,
      mainAgentId: body.mainAgentId,
      status: body.status,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, project: updated });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || (/not found/i.test(err?.message || '') ? 404 : 500);
    if (status === 500) console.error('[projects] error:', err);
    return NextResponse.json({ error: status === 500 ? 'Something went wrong. Please try again.' : err.message || 'Failed to update project' }, { status });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(req, PERMISSIONS.CAMPAIGN_UPDATE);
    const { id } = await params;
    const deleted = await projectService.deleteProject(id, session.organizationId);
    if (!deleted) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Project deleted' });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || (/not found/i.test(err?.message || '') ? 404 : 500);
    if (status === 500) console.error('[projects] error:', err);
    return NextResponse.json({ error: status === 500 ? 'Something went wrong. Please try again.' : err.message || 'Failed to delete project' }, { status });
  }
}