import { query } from '@/lib/db/db';

// Columns projectService depends on. Also applied by the db.ts incremental migrations; repeated
// lazily here so a process whose schema check already ran still self-heals on first use.
const PROJECT_COLUMN_DDL = [
  "ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS main_agent_id VARCHAR(100);",
  "ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE';",
  "ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;",
  "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);",
  "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);"
];
const globalForProjects = globalThis as unknown as { __projectColumnsReady?: Promise<void> };
function ensureProjectColumns(): Promise<void> {
  if (!globalForProjects.__projectColumnsReady) {
    globalForProjects.__projectColumnsReady = (async () => {
      for (const stmt of PROJECT_COLUMN_DDL) {
        try {
          await query(stmt);
        } catch (err) {
          console.warn('[projects] schema self-heal skipped:', err instanceof Error ? err.message : err);
        }
      }
    })();
  }
  return globalForProjects.__projectColumnsReady;
}

export interface ProjectRecord {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  main_agent_id: string | null;
  main_agent_name?: string;
  status: string;
  metadata: Record<string, any>;
  campaign_count?: number;
  total_calls?: number;
  created_at: string;
  updated_at: string;
}

export const projectService = {
  async listProjects(organizationId: string): Promise<ProjectRecord[]> {
    await ensureProjectColumns();
    const res = await query(
      `
      SELECT 
        p.*,
        a.name AS main_agent_name,
        COUNT(DISTINCT cp.id)::int AS campaign_count,
        COUNT(DISTINCT cr.id)::int AS total_calls
      FROM public.projects p
      LEFT JOIN public.agents a ON a.id = p.main_agent_id
      LEFT JOIN public.campaigns cp ON cp.project_id = p.id
      LEFT JOIN public.call_records cr ON cr.project_id = p.id
      WHERE p.organization_id = $1
      GROUP BY p.id, a.name
      ORDER BY p.created_at DESC;
      `,
      [organizationId]
    );
    return res.rows;
  },

  async getProjectById(id: string, organizationId: string): Promise<ProjectRecord | null> {
    await ensureProjectColumns();
    const res = await query(
      `
      SELECT 
        p.*,
        a.name AS main_agent_name,
        COUNT(DISTINCT cp.id)::int AS campaign_count,
        COUNT(DISTINCT cr.id)::int AS total_calls
      FROM public.projects p
      LEFT JOIN public.agents a ON a.id = p.main_agent_id
      LEFT JOIN public.campaigns cp ON cp.project_id = p.id
      LEFT JOIN public.call_records cr ON cr.project_id = p.id
      WHERE p.id = $1 AND p.organization_id = $2
      GROUP BY p.id, a.name;
      `,
      [id, organizationId]
    );
    return res.rows[0] || null;
  },

  async createProject(params: {
    organizationId: string;
    name: string;
    description?: string;
    mainAgentId?: string;
  }): Promise<ProjectRecord> {
    await ensureProjectColumns();
    const res = await query(
      `
      INSERT INTO public.projects (organization_id, name, description, main_agent_id)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
      `,
      [
        params.organizationId,
        params.name.trim(),
        params.description?.trim() || null,
        params.mainAgentId || null,
      ]
    );
    return res.rows[0];
  },

  async updateProject(
    id: string,
    organizationId: string,
    params: {
      name?: string;
      description?: string;
      mainAgentId?: string;
      status?: string;
    }
  ): Promise<ProjectRecord | null> {
    await ensureProjectColumns();
    const updates: string[] = [];
    const values: any[] = [id, organizationId];
    let idx = 3;

    if (params.name !== undefined) {
      updates.push(`name = $${idx++}`);
      values.push(params.name.trim());
    }
    if (params.description !== undefined) {
      updates.push(`description = $${idx++}`);
      values.push(params.description?.trim() || null);
    }
    if (params.mainAgentId !== undefined) {
      updates.push(`main_agent_id = $${idx++}`);
      values.push(params.mainAgentId || null);
    }
    if (params.status !== undefined) {
      updates.push(`status = $${idx++}`);
      values.push(params.status);
    }

    if (updates.length === 0) {
      return this.getProjectById(id, organizationId);
    }

    updates.push(`updated_at = timezone('utc', now())`);

    const res = await query(
      `
      UPDATE public.projects
      SET ${updates.join(', ')}
      WHERE id = $1 AND organization_id = $2
      RETURNING *;
      `,
      values
    );

    return res.rows[0] || null;
  },

  async deleteProject(id: string, organizationId: string): Promise<boolean> {
    await ensureProjectColumns();
    const res = await query(
      `DELETE FROM public.projects WHERE id = $1 AND organization_id = $2;`,
      [id, organizationId]
    );
    return (res.rowCount ?? 0) > 0;
  },
};