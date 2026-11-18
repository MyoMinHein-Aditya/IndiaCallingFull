import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { bolnaService, BolnaApiError } from '@/lib/services/bolnaService';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';
import { billingService } from '@/lib/billing/billingService';
import { generateCorrelationId, logServerError } from '@/lib/utils/structuredLogger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const correlationId = request.headers.get('x-correlation-id') || generateCorrelationId('test_call');

  try {
    const session = await requireSession(request);
    const { id: agentId } = await params;
    const body = await request.json().catch(() => ({}));
    const rawRecipientPhone = body.recipientPhone || body.phone || body.recipient_phone;

    if (!rawRecipientPhone || typeof rawRecipientPhone !== 'string' || !rawRecipientPhone.trim()) {
      logServerError({
        correlationId,
        route: `/api/agents/${agentId}/test-call`,
        method: 'POST',
        category: 'VALIDATION',
        errorCode: 'MISSING_RECIPIENT_PHONE',
        message: 'Recipient phone number is required',
        organizationId: session.organizationId,
        userId: session.userId,
      });

      return NextResponse.json(
        {
          error: 'Recipient phone number is required. Please provide a valid 10-digit Indian mobile number or E.164 format (+91XXXXXXXXXX).',
          code: 'MISSING_RECIPIENT_PHONE',
          correlationId,
        },
        { status: 400 }
      );
    }

    // 1. Validate and normalize Indian phone number format
    let normalizedPhone: string;
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(rawRecipientPhone.trim());
    } catch (err: any) {
      logServerError({
        correlationId,
        route: `/api/agents/${agentId}/test-call`,
        method: 'POST',
        category: 'VALIDATION',
        errorCode: 'INVALID_PHONE_NUMBER',
        message: err.message || 'Invalid Indian phone number',
        organizationId: session.organizationId,
        userId: session.userId,
        details: { phoneInput: telecomCompliance.maskPhone(String(rawRecipientPhone)) },
      });

      return NextResponse.json(
        {
          error: err.message || 'Invalid Indian phone number. Please enter a valid 10-digit Indian mobile number.',
          code: 'INVALID_PHONE_NUMBER',
          correlationId,
        },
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
        { error: 'Agent not found', correlationId },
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
          correlationId,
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
    const scheduleValidation = telecomCompliance.validateDispatchSchedule({
      callCategory: 'TEST',
      organizationSettings: org,
      allowDevBypass:
        process.env.ALLOW_DEV_TEST_CALLS === 'true' ||
        process.env.NODE_ENV !== 'production' ||
        body.bypassCallingHours === true,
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
            correlationId,
          }),
        ]
      );

      return NextResponse.json(
        {
          error: scheduleValidation.errorCode || 'TRAI_CALLING_HOURS_RESTRICTION',
          reason: scheduleValidation.reason,
          currentIstTime: scheduleValidation.currentIstTime,
          nextPermittedWindow: scheduleValidation.nextPermittedWindow,
          correlationId,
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
      logServerError({
        correlationId,
        route: `/api/agents/${agentId}/test-call`,
        method: 'POST',
        category: 'VALIDATION',
        errorCode: 'AGENT_NOT_SYNCHRONIZED',
        message: `Agent ${agentId} is not synchronized with Bolna Voice AI (bolna_agent_id: ${bolnaAgentId || 'null'}).`,
        organizationId: session.organizationId,
        userId: session.userId,
        details: {
          agentId,
          bolnaAgentId: bolnaAgentId || null,
          syncStatus: agent.sync_status || 'DRAFT',
        },
      });

      return NextResponse.json(
        {
          error: 'Agent is not synchronized with Bolna Voice AI. Please synchronize the agent before initiating a test call.',
          canSync: true,
          internalAgentId: agentId,
          bolnaAgentId: null,
          syncStatus: agent.sync_status || 'DRAFT',
          correlationId,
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

        logServerError({
          correlationId,
          route: `/api/agents/${agentId}/test-call`,
          method: 'POST',
          category: 'BOLNA_API',
          errorCode: 'BOLNA_AGENT_NOT_FOUND',
          message: `Bolna Agent (${bolnaAgentId}) was not found on your Bolna account.`,
          organizationId: session.organizationId,
          userId: session.userId,
          details: { agentId, bolnaAgentId },
        });

        return NextResponse.json(
          {
            error: `Bolna Agent (${bolnaAgentId}) was not found on your Bolna account. The agent may have been removed or created under a different account. Please synchronize the agent to provision it.`,
            canSync: true,
            internalAgentId: agentId,
            bolnaAgentId,
            syncStatus: 'OUT_OF_SYNC',
            correlationId,
          },
          { status: 404 }
        );
      }

      logServerError({
        correlationId,
        route: `/api/agents/${agentId}/test-call`,
        method: 'POST',
        category: 'BOLNA_API',
        errorCode: 'BOLNA_AGENT_VERIFICATION_FAILED',
        message: verifyRes.error || 'Bolna Agent verification failed',
        organizationId: session.organizationId,
        userId: session.userId,
        details: { agentId, bolnaAgentId, statusCode: verifyRes.statusCode },
      });

      return NextResponse.json(
        {
          error: `Bolna Agent verification failed (${verifyRes.statusCode}): ${verifyRes.error}`,
          canSync: true,
          internalAgentId: agentId,
          bolnaAgentId,
          syncStatus: 'FAILED',
          correlationId,
        },
        { status: verifyRes.statusCode || 502 }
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
      const statusCode = dispatchErr.statusCode || (
        errMsg.includes('401') || errMsg.includes('Authentication Failed') ? 401 :
        errMsg.includes('404') || errMsg.includes('not found') ? 404 :
        (dispatchErr.isTrialRestriction || errMsg.includes('Trial accounts can only make calls')) ? 400 :
        502
      );

      logServerError(
        {
          correlationId,
          route: `/api/agents/${agentId}/test-call`,
          method: 'POST',
          category: 'BOLNA_API',
          errorCode: dispatchErr.isTrialRestriction ? 'BOLNA_TRIAL_RESTRICTION' : 'BOLNA_DISPATCH_FAILED',
          message: errMsg,
          organizationId: session.organizationId,
          userId: session.userId,
          details: {
            agentId,
            bolnaAgentId,
            recipientPhone: telecomCompliance.maskPhone(normalizedPhone),
            statusCode,
            providerError: dispatchErr.providerError,
          },
        },
        dispatchErr
      );

      if (statusCode === 404) {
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
            syncStatus: 'OUT_OF_SYNC',
            correlationId,
          },
          { status: 404 }
        );
      }

      if (statusCode === 401) {
        return NextResponse.json(
          {
            error: errMsg,
            isBolnaAuthError: true,
            internalAgentId: agentId,
            bolnaAgentId,
            help: 'Check your BOLNA_API_KEY in Settings > Integrations.',
            correlationId,
          },
          { status: 401 }
        );
      }

      if (statusCode === 400) {
        return NextResponse.json(
          {
            error: errMsg,
            isTrialRestriction: Boolean(dispatchErr.isTrialRestriction),
            providerError: dispatchErr.providerError || null,
            internalAgentId: agentId,
            bolnaAgentId,
            help: dispatchErr.isTrialRestriction
              ? 'Verify the recipient phone number in your Bolna dashboard or upgrade your Bolna plan to call unverified numbers.'
              : 'The upstream provider rejected the request. Please verify the agent configuration and recipient phone.',
            correlationId,
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          error: errMsg,
          providerError: dispatchErr.providerError || null,
          internalAgentId: agentId,
          bolnaAgentId,
          correlationId,
        },
        { status: statusCode }
      );
    }

    // 6. Record call in database with call_type (TEST), billing clock, and sync_status
    const callRes = await db.query(
      `INSERT INTO public.call_records (
        organization_id, user_id, agent_id, provider_execution_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_requested_at, provider_request_started_at, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, $4, 'OUTBOUND', 'TEST', 'INITIATED', 'PENDING', $5, '+91-INDIACALLING', NOW(), NOW(), NOW(), NOW(), 'IN_PROGRESS', 3.5000)
      RETURNING *`,
      [
        session.organizationId,
        session.userId,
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
          correlationId,
        }),
      ]
    );

    return NextResponse.json({
      success: true,
      message: 'Test call dispatched successfully!',
      call: callRes.rows[0],
      executionId: dispatchRes.executionId,
      maskedPhone: telecomCompliance.maskPhone(normalizedPhone),
      correlationId,
    });
  } catch (error: any) {
    const statusCode =
      error.statusCode ||
      (error.name === 'AuthenticationError' ? 401 : 500);

    logServerError(
      {
        correlationId,
        route: '/api/agents/[id]/test-call',
        method: 'POST',
        category: error.name === 'AuthenticationError' ? 'AUTH' : 'SYSTEM',
        errorCode: error.name === 'AuthenticationError' ? 'AUTH_REQUIRED' : 'TEST_CALL_UNHANDLED_ERROR',
        message: error.message || 'Failed to dispatch test call',
      },
      error
    );

    return NextResponse.json(
      {
        error: error.message || 'Failed to dispatch test call',
        statusCode,
        correlationId,
      },
      { status: statusCode }
    );
  }
}
