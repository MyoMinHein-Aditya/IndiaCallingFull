import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { complianceService } from '@/lib/services/complianceService';
import { platformPolicy } from '@/lib/auth/platform';
import { billingService } from '@/lib/billing/billingService';
import { structuredLogger } from '@/lib/utils/structuredLogger';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const correlationId = request.headers.get('x-correlation-id') || structuredLogger.generateCorrelationId('test_call');

  try {
    const session = await requireSession(request, PERMISSIONS.CALL_DISPATCH);
    const { id: agentId } = await params;
    const body = await request.json().catch(() => ({}));
    const rawRecipientPhone = body.recipientPhone || body.phone || body.recipient_phone;

    if (!rawRecipientPhone || typeof rawRecipientPhone !== 'string' || !rawRecipientPhone.trim()) {
      structuredLogger.logServerError({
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
      structuredLogger.logServerError({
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

    // 3a. Suppression / DND list: never dial a suppressed or DNC number, test calls included
    const suppression = await complianceService.getSuppressionBlock(session.organizationId, normalizedPhone);
    if (suppression) {
      return NextResponse.json(
        { error: suppression.reason, code: suppression.code, message: suppression.reason, correlationId },
        { status: 422 }
      );
    }

    // Client-supplied bypass is ignored unless the caller is a platform super admin (audited).
    const platformBypass = await platformPolicy.resolveCallingHoursBypass({
      session,
      requested: body.bypassCallingHours,
      resourceType: 'AGENT',
      resourceId: agentId,
    });

    // 3b. Server-Side Regulatory Calling Time Policy (TASK 3)
    const scheduleValidation = telecomCompliance.validateDispatchSchedule({
      callCategory: 'TEST',
      organizationSettings: org,
      allowDevBypass:
        process.env.ALLOW_DEV_TEST_CALLS === 'true' ||
        process.env.NODE_ENV !== 'production' ||
        platformBypass,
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

    // 4. Retrieve & Verify voice engine External Agent ID
    let bolnaAgentId = agent.bolna_agent_id;

    // If agent is missing voice engine ID or not yet synced, auto-sync on the fly with voice engine
    if (
      !bolnaAgentId ||
      bolnaAgentId.startsWith('agent_') ||
      bolnaAgentId.startsWith('local-') ||
      bolnaAgentId.startsWith('mock-') ||
      agent.sync_status !== 'SYNCED'
    ) {
      // If agent has a real voice engine UUID, verify if it's already live on voice engine
      let verifiedExisting = false;
      if (
        bolnaAgentId &&
        !bolnaAgentId.startsWith('agent_') &&
        !bolnaAgentId.startsWith('local-') &&
        !bolnaAgentId.startsWith('mock-')
      ) {
        try {
          const directCheck = await bolnaService.getAgentFromBolna(bolnaAgentId);
          if (directCheck.success) {
            verifiedExisting = true;
            await db.query(
              `UPDATE public.agents
               SET sync_status = 'SYNCED',
                   sync_error = NULL,
                   last_synced_at = NOW(),
                   updated_at = NOW()
               WHERE id = $1 AND organization_id = $2`,
              [agentId, session.organizationId]
            );
          }
        } catch {
          verifiedExisting = false;
        }
      }

      if (!verifiedExisting) {
        const orgRes = await db.query(
          `SELECT name, display_name, industry FROM public.organizations WHERE id = $1`,
          [session.organizationId]
        );
        const org = orgRes.rows[0] || {};
        const autoSyncRes = await bolnaService.syncAgent(agent, org);

        if (autoSyncRes.success && autoSyncRes.bolnaAgentId && !autoSyncRes.bolnaAgentId.startsWith('local-')) {
          bolnaAgentId = autoSyncRes.bolnaAgentId;
          await db.query(
            `UPDATE public.agents
             SET bolna_agent_id = $1,
                 sync_status = 'SYNCED',
                 sync_error = NULL,
                 last_synced_at = NOW(),
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3`,
            [bolnaAgentId, agentId, session.organizationId]
          );
        } else {
          const syncMsg = autoSyncRes.error || 'Agent is not synchronized with IndiaCalling Voice AI. Please synchronize the agent before initiating a test call.';
          structuredLogger.logServerError({
            correlationId,
            route: `/api/agents/${agentId}/test-call`,
            method: 'POST',
            category: 'VALIDATION',
            errorCode: 'AGENT_NOT_SYNCHRONIZED',
            message: `Agent ${agentId} synchronization failed: ${syncMsg}`,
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
              error: syncMsg,
              canSync: true,
              internalAgentId: agentId,
              bolnaAgentId: null,
              syncStatus: agent.sync_status || 'DRAFT',
              correlationId,
            },
            { status: 400 }
          );
        }
      }
    }

    // Verify external agent actually exists on voice engine before dialing
    const verifyRes = await bolnaService.getAgentFromBolna(bolnaAgentId);
    if (!verifyRes.success) {
      if (verifyRes.statusCode === 404) {
        // Attempt automatic re-sync if agent was deleted remotely
        const orgRes = await db.query(
          `SELECT name, display_name, industry FROM public.organizations WHERE id = $1`,
          [session.organizationId]
        );
        const org = orgRes.rows[0] || {};
        const reSync = await bolnaService.syncAgent({ ...agent, bolna_agent_id: null }, org);
        if (reSync.success && reSync.bolnaAgentId && !reSync.bolnaAgentId.startsWith('local-')) {
          bolnaAgentId = reSync.bolnaAgentId;
          await db.query(
            `UPDATE public.agents
             SET bolna_agent_id = $1,
                 sync_status = 'SYNCED',
                 sync_error = NULL,
                 last_synced_at = NOW(),
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3`,
            [bolnaAgentId, agentId, session.organizationId]
          );
        } else {
          // Record out-of-sync status in database
          await db.query(
            `UPDATE public.agents SET sync_status = 'OUT_OF_SYNC', sync_error = $1, updated_at = NOW() WHERE id = $2`,
            [`Agent not found on voice engine (404). ID: ${bolnaAgentId}`, agentId]
          );

          structuredLogger.logServerError({
            correlationId,
            route: `/api/agents/${agentId}/test-call`,
            method: 'POST',
            category: 'BOLNA_API',
            errorCode: 'BOLNA_AGENT_NOT_FOUND',
            message: `Voice engine Agent (${bolnaAgentId}) was not found on your voice engine account.`,
            organizationId: session.organizationId,
            userId: session.userId,
            details: { agentId, bolnaAgentId },
          });

          return NextResponse.json(
            {
              error: `Voice Agent (${bolnaAgentId}) was not found on your telephony gateway. Please synchronize the agent to provision it.`,
              canSync: true,
              internalAgentId: agentId,
              bolnaAgentId,
              syncStatus: 'OUT_OF_SYNC',
              correlationId,
            },
            { status: 404 }
          );
        }
      } else {

      structuredLogger.logServerError({
        correlationId,
        route: `/api/agents/${agentId}/test-call`,
        method: 'POST',
        category: 'BOLNA_API',
        errorCode: 'BOLNA_AGENT_VERIFICATION_FAILED',
        message: verifyRes.error || 'Voice Agent verification failed',
        organizationId: session.organizationId,
        userId: session.userId,
        details: { agentId, bolnaAgentId, statusCode: verifyRes.statusCode },
      });

      return NextResponse.json(
        {
          error: `Voice Agent verification failed (${verifyRes.statusCode}): ${verifyRes.error}`,
          canSync: true,
          internalAgentId: agentId,
          bolnaAgentId,
          syncStatus: 'FAILED',
          correlationId,
        },
        { status: verifyRes.statusCode || 502 }
      );
      }
    }

    // 5. Dispatch Call via voice engine with verified external ID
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

      structuredLogger.logServerError(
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
            help: 'Check your Telephony Gateway API Key in Settings > Integrations.',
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
              ? 'Verify the recipient phone number or upgrade your telephony plan to call unverified numbers.'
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

    // 5b. Resolve or provision lead record for this test call recipient
    let testLeadId: string | null = null;
    try {
      const existingLead = await db.query(
        `SELECT id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
        [session.organizationId, normalizedPhone]
      );
      if (existingLead.rowCount && existingLead.rowCount > 0) {
        testLeadId = existingLead.rows[0].id;
      } else {
        const prospectName = `Test Contact (${normalizedPhone.slice(-4)})`;
        const newLead = await db.query(
          `INSERT INTO public.leads (
             organization_id, full_name, phone_e164, status, qualification_status, source, metadata
           ) VALUES ($1, $2, $3, 'CONTACTED', 'UNQUALIFIED', 'TEST_CALL', $4)
           RETURNING id`,
          [
            session.organizationId,
            prospectName,
            normalizedPhone,
            JSON.stringify({ agentId, executionId: dispatchRes.executionId, createdVia: 'TEST_CALL_DISPATCH' }),
          ]
        );
        testLeadId = newLead.rows[0]?.id || null;
      }
    } catch {
      // Non-blocking lead provision
    }

    // 6. Record call in database with call_type (TEST), billing clock, sync_status, and linked lead_id
    const initialTransferDest = agent.transfer_enabled && agent.transfer_destination ? agent.transfer_destination : null;
    const initialTransferStatus = agent.transfer_enabled ? 'NOT_REQUESTED' : null;

    const callRes = await db.query(
      `INSERT INTO public.call_records (
        organization_id, user_id, agent_id, lead_id, provider_execution_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_requested_at, provider_request_started_at, dispatch_accepted_at, billing_status, rate_per_minute,
        transfer_destination, transfer_status
      ) VALUES ($1, $2, $3, $4, $5, $5, 'OUTBOUND', 'TEST', 'INITIATED', 'PENDING', $6, '+91-INDIACALLING', NOW(), NOW(), NOW(), NOW(), 'IN_PROGRESS', ${CUSTOMER_RATE_PER_MIN}, $7, $8)
      RETURNING *`,
      [
        session.organizationId,
        session.userId,
        agentId,
        testLeadId,
        dispatchRes.executionId,
        normalizedPhone,
        initialTransferDest,
        initialTransferStatus,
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
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode =
      error.statusCode ||
      (error.name === 'AuthenticationError' ? 401 : 500);

    structuredLogger.logServerError(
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
