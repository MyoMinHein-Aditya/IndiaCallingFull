import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';
import { billingService } from '@/lib/billing/billingService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;
    const body = await request.json().catch(() => ({}));
    const { bypassCallingHours = true } = body;

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_DISPATCH, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to execute campaigns' },
        { status: 403 }
      );
    }

    // 1. Fetch Campaign and Agent
    const campRes = await db.query(
      `SELECT c.*, a.bolna_agent_id, a.name as agent_name, a.agent_mode,
              a.prompt_canvas, a.primary_language, a.voice_provider, a.voice_id,
              a.llm_provider, a.llm_model, a.canonical_config, a.objective
       FROM public.campaigns c
       JOIN public.agents a ON c.agent_id = a.id
       WHERE c.id = $1 AND c.organization_id = $2`,
      [campaignId, session.organizationId]
    );

    if (campRes.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    const campaign = campRes.rows[0];

    // 2. Postpaid Calling Access Verification (₹0 balance NEVER blocks calling)
    const access = await billingService.verifyCallingAccess(session.organizationId);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason || 'Calling access suspended due to overdue invoice' },
        { status: 403 }
      );
    }

    const orgRes = await db.query(
      `SELECT id, name, display_name, industry
       FROM public.organizations
       WHERE id = $1`,
      [session.organizationId]
    );
    const org = orgRes.rows[0];

    // 3. Ensure Bolna Agent exists; sync if needed
    let bolnaAgentId = campaign.bolna_agent_id;
    if (!bolnaAgentId || bolnaAgentId.startsWith('mock-') || bolnaAgentId.startsWith('local-')) {
      const syncResult = await bolnaService.syncAgent(
        {
          name: campaign.agent_name,
          agentMode: campaign.agent_mode,
          objective: campaign.objective,
          promptCanvas: campaign.prompt_canvas,
          primaryLanguage: campaign.primary_language,
          voiceProvider: campaign.voice_provider,
          voiceId: campaign.voice_id,
          llmProvider: campaign.llm_provider,
          llmModel: campaign.llm_model,
          canonicalConfig: campaign.canonical_config,
        },
        {
          id: session.organizationId,
          name: org.name,
          displayName: org.display_name,
          industry: org.industry,
        }
      );

      if (syncResult.success && syncResult.bolnaAgentId) {
        bolnaAgentId = syncResult.bolnaAgentId;
        await db.query(
          `UPDATE public.agents SET bolna_agent_id = $1, sync_status = $2 WHERE id = $3`,
          [bolnaAgentId, syncResult.syncStatus, campaign.agent_id]
        );
      } else {
        return NextResponse.json(
          { error: `Cannot run campaign: Agent sync failed (${syncResult.error})` },
          { status: 502 }
        );
      }
    }

    // 4. Fetch pending leads up to concurrency limit
    const concurrency = Math.min(campaign.concurrency_limit || 5, 20);
    const leadsRes = await db.query(
      `SELECT * FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2 AND status IN ('NEW', 'QUEUED')
       ORDER BY created_at ASC
       LIMIT $3`,
      [campaignId, session.organizationId, concurrency]
    );

    const pendingLeads = leadsRes.rows;
    if (pendingLeads.length === 0) {
      // Mark campaign completed if no more leads
      await db.query(
        `UPDATE public.campaigns SET status = 'COMPLETED', updated_at = NOW() WHERE id = $1`,
        [campaignId]
      );
      return NextResponse.json({
        success: true,
        message: 'No pending leads in this campaign. Status updated to COMPLETED.',
        dispatchedCount: 0,
      });
    }

    // 5. Update campaign status to RUNNING
    await db.query(
      `UPDATE public.campaigns SET status = 'RUNNING', updated_at = NOW() WHERE id = $1`,
      [campaignId]
    );

    // 6. Dispatch calls to pending leads
    const dispatched: any[] = [];
    const dispatchErrors: any[] = [];

    for (const lead of pendingLeads) {
      try {
        const dispatchResult = await bolnaService.dispatchCall({
          agentId: bolnaAgentId,
          recipientPhone: lead.phone_e164,
          leadName: lead.full_name,
          userData: {
            lead_id: lead.id,
            campaign_id: campaignId,
            ...(lead.dynamic_variables || {}),
          },
          organizationId: session.organizationId,
          bypassCallingHours: Boolean(bypassCallingHours),
        });

        // Insert call record
        const callInsert = await db.query(
          `INSERT INTO public.call_records (
             organization_id, campaign_id, agent_id, lead_id,
             bolna_execution_id, direction, status, recipient_phone,
             caller_phone, start_time
           ) VALUES ($1, $2, $3, $4, $5, 'OUTBOUND', 'INITIATED', $6, '+91-INDIACALLING', NOW())
           RETURNING id`,
          [
            session.organizationId,
            campaignId,
            campaign.agent_id,
            lead.id,
            dispatchResult.executionId,
            lead.phone_e164,
          ]
        );

        // Update lead status
        await db.query(
          `UPDATE public.leads SET status = 'CONTACTED', updated_at = NOW() WHERE id = $1`,
          [lead.id]
        );

        dispatched.push({
          leadId: lead.id,
          phone: telecomCompliance.maskPhone(lead.phone_e164),
          callId: callInsert.rows[0].id,
          executionId: dispatchResult.executionId,
        });
      } catch (err: any) {
        dispatchErrors.push({
          leadId: lead.id,
          error: err.message,
        });
      }
    }

    // Update campaign counters
    await db.query(
      `UPDATE public.campaigns
       SET completed_leads = completed_leads + $1,
           updated_at = NOW()
       WHERE id = $2`,
      [dispatched.length, campaignId]
    );

    return NextResponse.json({
      success: true,
      message: `Dispatched ${dispatched.length} calls for campaign '${campaign.name}'`,
      campaignStatus: 'RUNNING',
      dispatchedCount: dispatched.length,
      dispatched,
      errors: dispatchErrors.length > 0 ? dispatchErrors : undefined,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to start campaign' },
      { status: 500 }
    );
  }
}
