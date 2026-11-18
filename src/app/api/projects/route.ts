import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { projectService } from '@/lib/services/projectService';

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession(req);
    const projects = await projectService.listProjects(session.organizationId);
    return NextResponse.json({ success: true, projects });
  } catch (err: any) {
    const status = err.statusCode || 500;
    return NextResponse.json({ error: err.message || 'Failed to list projects' }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession(req);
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
    const status = err.statusCode || 500;
    return NextResponse.json({ error: err.message || 'Failed to create project' }, { status });
  }
}