import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);

    // 1. Lead statuses aggregation
    const statusRes = await db.query(
      `SELECT status, COUNT(*)::int as count
       FROM public.leads
       WHERE organization_id = $1
       GROUP BY status`,
      [session.organizationId]
    );

    // 2. Call qualification breakdown (HOT, WARM, COLD, etc.)
    const qualRes = await db.query(
      `SELECT qualification_status, COUNT(*)::int as count
       FROM public.call_records
       WHERE organization_id = $1 AND qualification_status IS NOT NULL
       GROUP BY qualification_status`,
      [session.organizationId]
    );

    // 3. Sentiment breakdown
    const sentimentRes = await db.query(
      `SELECT COALESCE(sentiment, 'NEUTRAL') as sentiment, COUNT(*)::int as count
       FROM public.call_records
       WHERE organization_id = $1 AND sentiment IS NOT NULL
       GROUP BY sentiment`,
      [session.organizationId]
    );

    // 4. Recent analyzed calls with key extractions
    const recentAnalyzed = await db.query(
      `SELECT cr.id, cr.start_time, cr.duration_seconds, cr.qualification_status,
              cr.sentiment, cr.intent, cr.extraction_data, cr.recipient_phone,
              l.full_name as lead_name, a.name as agent_name
       FROM public.call_records cr
       LEFT JOIN public.leads l ON cr.lead_id = l.id
       LEFT JOIN public.agents a ON cr.agent_id = a.id
       WHERE cr.organization_id = $1 AND cr.status = 'COMPLETED'
       ORDER BY cr.start_time DESC
       LIMIT 10`,
      [session.organizationId]
    );

    const statusCounts: Record<string, number> = {};
    for (const r of statusRes.rows) {
      statusCounts[r.status] = r.count;
    }

    const qualCounts: Record<string, number> = {};
    for (const r of qualRes.rows) {
      qualCounts[r.qualification_status] = r.count;
    }

    const sentimentCounts: Record<string, number> = {};
    for (const r of sentimentRes.rows) {
      sentimentCounts[r.sentiment] = r.count;
    }

    const totalLeads = Object.values(statusCounts).reduce((a, b) => a + b, 0);
    const contacted = (statusCounts['CONTACTED'] || 0) + (statusCounts['INTERESTED'] || 0) + (statusCounts['QUALIFIED'] || 0);
    const interested = (statusCounts['INTERESTED'] || 0) + (statusCounts['QUALIFIED'] || 0);
    const qualified = statusCounts['QUALIFIED'] || 0;

    return NextResponse.json({
      success: true,
      funnel: {
        totalLeads,
        contacted,
        interested,
        qualified,
        contactRate: totalLeads > 0 ? ((contacted / totalLeads) * 100).toFixed(1) : '0',
        interestRate: contacted > 0 ? ((interested / contacted) * 100).toFixed(1) : '0',
        qualificationRate: interested > 0 ? ((qualified / interested) * 100).toFixed(1) : '0',
      },
      leadStatuses: statusCounts,
      qualifications: {
        HOT: qualCounts['HOT'] || 0,
        WARM: qualCounts['WARM'] || 0,
        COLD: qualCounts['COLD'] || 0,
        NOT_INTERESTED: qualCounts['NOT_INTERESTED'] || 0,
        NEEDS_REVIEW: qualCounts['NEEDS_REVIEW'] || 0,
      },
      sentiments: {
        POSITIVE: sentimentCounts['POSITIVE'] || 0,
        NEUTRAL: sentimentCounts['NEUTRAL'] || 0,
        NEGATIVE: sentimentCounts['NEGATIVE'] || 0,
      },
      recentExtractions: recentAnalyzed.rows,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch lead analysis' },
      { status }
    );
  }
}
