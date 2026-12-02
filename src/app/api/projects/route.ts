import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { projectService } from '@/lib/services/projectService';

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession(req, PERMISSIONS.CAMPAIGN_VIEW);
    const projects = await projectService.listProjects(session.organizationId);
    return NextResponse.json({ success: true, projects });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || (/not found/i.test(err?.message || '') ? 404 : 500);
    if (status === 500) console.error('[projects] error:', err);
    return NextResponse.json({ error: status === 500 ? 'Something went wrong. Please try again.' : err.message || 'Failed to list projects' }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession(req, PERMISSIONS.CAMPAIGN_CREATE);
    const body = await req.json();

    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ error: 'Project name is required' }, { status: 400 });
    }

    const project = await projectService.createProject({
      organizationId: session.organizationId,
      name: body.name,
      description: body.description,
      mainAgentId: body.mainAgentId,
    });

    return NextResponse.json({ success: true, project }, { status: 201 });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = err.statusCode || (/not found/i.test(err?.message || '') ? 404 : 500);
    if (status === 500) console.error('[projects] error:', err);
    return NextResponse.json({ error: status === 500 ? 'Something went wrong. Please try again.' : err.message || 'Failed to create project' }, { status });
  }
}