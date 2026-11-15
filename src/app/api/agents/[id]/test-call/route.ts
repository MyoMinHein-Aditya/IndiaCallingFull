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
    const { id: agentId } = await params;
    const body = await request.json().catch(() => ({}));
    const { recipientPhone } = body;

    if (!recipientPhone) {
      return NextResponse.json(
        { error: 'Recipient phone number is required' },
        { status: 400 }
      );
    }

    // 1. Validate phone number format
    let normalizedPhone: string;
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(recipientPhone);
    } catch (err: any) {
      return NextResponse.json(
        { error: err.message || 'Invalid Indian phone number' },
        { status: 400 }
      );
    }

    // 2. Fetch agent with tenant isolation
    const agentRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Agent not found' },
        { status: 404 }
      );
    }

    const agent = agentRes.rows[0];

    // 3. Postpaid Calling Access Verification (₹0 balance NEVER blocks calling)
    const access = await billingService.verifyCallingAccess(session.organizationId);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error: access.reason || 'Calling access suspended due to overdue invoice',
        },
        { status: 403 }
      );
    }

    const orgRes = await db.query(
      `SELECT name, display_name, industry FROM public.organizations WHERE id = $1`,
      [session.organizationId]
    );
    const org = orgRes.rows[0];

    // 3b. Server-Side Regulatory Calling Time Policy (TASK 3)
    // Enforced inside Next.js server-side service. Ordinary users cannot bypass.
    const scheduleValidation = telecomCompliance.validateDispatchSchedule({
      callCategory: 'TEST',
      organizationSettings: org,
      allowDevBypass: process.env.ALLOW_DEV_TEST_CALLS === 'true',
    });

    if (!scheduleValidation.isPermitted) {
      await db.query(
        `INSERT INTO public.audit_logs (
           organization_id, user_id, action, resource_type, resource_id, details
         ) VALUES ($1, $2, 'CALL_DISPATCH_BLOCKED', 'CALL', $3, $4)`,
        [
          session.organizationId,
          session.userId,
          agentId,
          JSON.stringify({
            reason: scheduleValidation.reason,
            errorCode: scheduleValidation.errorCode,
            currentIstTime: scheduleValidation.currentIstTime,
            recipientPhone: telecomCompliance.maskPhone(normalizedPhone),
            callCategory: 'TEST',
          }),
        ]
      );

      return NextResponse.json(
        {
          error: scheduleValidation.errorCode || 'TRAI_CALLING_HOURS_RESTRICTION',
          reason: scheduleValidation.reason,
          currentIstTime: scheduleValidation.currentIstTime,
          nextPermittedWindow: scheduleValidation.nextPermittedWindow,
        },
        { status: 403 }
      );
    }

    // 4. Retrieve & Verify Bolna External Agent ID
    const bolnaAgentId = agent.bolna_agent_id;

    // Strict validation: Reject missing, placeholder, or internal IDs
    if (
      !bolnaAgentId ||
      bolnaAgentId.startsWith('agent_') ||
      bolnaAgentId.startsWith('local-') ||
      bolnaAgentId.startsWith('mock-')
    ) {
      return NextResponse.json(
        {
          error: 'Agent is not synchronized with Bolna Voice AI. Please synchronize the agent before initiating a test call.',
          canSync: true,
          internalAgentId: agentId,
          bolnaAgentId: null,
          syncStatus: agent.sync_status || 'DRAFT',
        },
        { status: 400 }
      );
    }

    // Verify external agent actually exists on Bolna Cloud before dialing
    const verifyRes = await bolnaService.getAgentFromBolna(bolnaAgentId);
    if (!verifyRes.success) {
      if (verifyRes.statusCode === 404) {
        // Record out-of-sync status in database
        await db.query(
          `UPDATE public.agents SET sync_status = 'OUT_OF_SYNC', sync_error = $1, updated_at = NOW() WHERE id = $2`,
          [`Agent not found on Bolna Cloud (404). ID: ${bolnaAgentId}`, agentId]
        );

        return NextResponse.json(
          {
            error: `Bolna Agent (${bolnaAgentId}) was not found on your Bolna account. The agent may have been removed or created under a different account. Please synchronize the agent to provision it.`,
            canSync: true,
            internalAgentId: agentId,
            bolnaAgentId,
            syncStatus: 'OUT_OF_SYNC',
          },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          error: `Bolna Agent verification failed (${verifyRes.statusCode}): ${verifyRes.error}`,
          canSync: true,
          internalAgentId: agentId,
          bolnaAgentId,
          syncStatus: 'FAILED',
        },
        { status: 502 }
      );
    }

    // 5. Dispatch Call via Bolna with verified external ID
    let dispatchRes;
    try {
      dispatchRes = await bolnaService.dispatchCall({
        agentId: bolnaAgentId,
        recipientPhone: normalizedPhone,
        leadName: 'Test Call Lead',
        organizationId: session.organizationId,
        bypassCallingHours: process.env.ALLOW_DEV_TEST_CALLS === 'true',
      });
    } catch (dispatchErr: any) {
      const errMsg = dispatchErr.message || 'Call dispatch failed';
      const is404 = errMsg.includes('404') || errMsg.includes('not found');
      const is401 = errMsg.includes('401') || errMsg.includes('Authentication Failed') || errMsg.includes('Access token not provided');
      const isTrial400 = errMsg.includes('Trial accounts can only make calls to verified phone numbers');

      if (is404) {
        await db.query(
          `UPDATE public.agents SET sync_status = 'OUT_OF_SYNC', sync_error = $1, updated_at = NOW() WHERE id = $2`,
          [errMsg, agentId]
        );
        return NextResponse.json(
          {
            error: errMsg,
            canSync: true,
            internalAgentId: agentId,
            bolnaAgentId,
          },
          { status: 404 }
        );
      }

      if (is401) {
        return NextResponse.json(
          {
            error: errMsg,
            isBolnaAuthError: true,
            internalAgentId: agentId,
            bolnaAgentId,
            help: 'Check your BOLNA_API_KEY in Settings > Integrations.',
          },
          { status: 401 }
        );
      }

      if (isTrial400) {
        return NextResponse.json(
          {
            error: errMsg,
            isTrialRestriction: true,
            internalAgentId: agentId,
            bolnaAgentId,
            help: 'Verify the recipient phone number in your Bolna dashboard or upgrade your Bolna plan to call unverified numbers.',
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          error: errMsg,
          internalAgentId: agentId,
          bolnaAgentId,
        },
        { status: 502 }
      );
    }

    // 6. Record call in database with call_type and sync_status
    const callRes = await db.query(
      `INSERT INTO public.call_records (
        organization_id, agent_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone, start_time
      ) VALUES ($1, $2, $3, 'OUTBOUND', 'TEST', 'INITIATED', 'PENDING', $4, '+91-INDIACALLING', NOW())
      RETURNING *`,
      [
        session.organizationId,
        agentId,
        dispatchRes.executionId,
        normalizedPhone,
      ]
    );

    // 7. Log audit event
    await db.query(
      `INSERT INTO public.audit_logs (
        organization_id, user_id, action, resource_type, resource_id, details
      ) VALUES ($1, $2, 'CALL_DISPATCH_PERMITTED', 'CALL', $3, $4)`,
      [
        session.organizationId,
        session.userId,
        callRes.rows[0].id,
        JSON.stringify({
          agentId,
          executionId: dispatchRes.executionId,
          recipientPhone: telecomCompliance.maskPhone(normalizedPhone),
          callType: 'TEST',
          status: 'INITIATED',
        }),
      ]
    );

    return NextResponse.json({
      success: true,
      message: 'Test call dispatched successfully!',
      call: callRes.rows[0],
      executionId: dispatchRes.executionId,
      maskedPhone: telecomCompliance.maskPhone(normalizedPhone),
    });
  } catch (error: any) {
    console.error('Test call dispatch failed:', error);
    const statusCode =
      error.statusCode ||
      (error.name === 'AuthenticationError' ? 401 : 500);

    return NextResponse.json(
      {
        error: error.message || 'Failed to dispatch test call',
        statusCode,
      },
      { status: statusCode }
    );
  }
}
