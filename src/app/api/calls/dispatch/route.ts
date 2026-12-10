import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { billingService } from '@/lib/billing/billingService';
import { structuredLogger } from '@/lib/utils/structuredLogger';
import { complianceService } from '@/lib/services/complianceService';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CALL_DISPATCH, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      agentId,
      recipientPhone,
      leadName = 'Direct Contact',
      dynamicVariables = {},
      leadId,
      // Single Customer / Manual Outbound fields
      customerName,
      company,
      location,
      projectName,
      requirement,
      notes,
      preferredLanguage,
      callType = 'DIRECT',
      saveOnly = false,
    } = body;

    const customerFullName = customerName || leadName || 'Direct Contact';

    if (!agentId || !recipientPhone) {
      return NextResponse.json(
        { error: 'agentId and recipientPhone are required' },
        { status: 400 }
      );
    }

    // 1. Normalize phone
    const normalizedPhone = telecomCompliance.normalizeIndiaPhone(recipientPhone);

    // 2. Fetch agent
    const agentRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }
    const agent = agentRes.rows[0];

    // 2b. If saveOnly is true, save contact to leads pipeline without dispatching call
    if (saveOnly) {
      const existingLead = await db.query(
        `SELECT id, metadata, dynamic_variables FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
        [session.organizationId, normalizedPhone]
      );

      const leadMeta = {
        company,
        location,
        projectName,
        requirement,
        notes,
        preferredLanguage,
        agentId,
        agentName: agent.name,
        createdVia: 'SINGLE_CUSTOMER_MANUAL',
      };

      const dynVars = {
        ...dynamicVariables,
        company,
        location,
        projectName,
        requirement,
        preferredLanguage,
      };

      let leadRecord;
      if (existingLead.rowCount && existingLead.rowCount > 0) {
        const existingId = existingLead.rows[0].id;
        const updateRes = await db.query(
          `UPDATE public.leads SET
             full_name = CASE WHEN $1 != 'Direct Contact' THEN $1 ELSE full_name END,
             company = COALESCE($2, company),
             location = COALESCE($3, location),
             notes = COALESCE($4, notes),
             metadata = COALESCE(metadata, '{}'::jsonb) || $5::jsonb,
             dynamic_variables = COALESCE(dynamic_variables, '{}'::jsonb) || $6::jsonb,
             updated_at = NOW()
           WHERE id = $7
           RETURNING *`,
          [
            customerFullName,
            company,
            location,
            notes,
            JSON.stringify(leadMeta),
            JSON.stringify(dynVars),
            existingId,
          ]
        );
        leadRecord = updateRes.rows[0];
      } else {
        const insertRes = await db.query(
          `INSERT INTO public.leads (
             organization_id, full_name, phone_e164, status, qualification_status, lead_temperature,
             company, location, notes, source, dynamic_variables, metadata
           ) VALUES ($1, $2, $3, 'NEW', 'UNQUALIFIED', 'UNCLASSIFIED', $4, $5, $6, 'SINGLE_CUSTOMER', $7::jsonb, $8::jsonb)
           RETURNING *`,
          [
            session.organizationId,
            customerFullName,
            normalizedPhone,
            company,
            location,
            notes,
            JSON.stringify(dynVars),
            JSON.stringify(leadMeta),
          ]
        );
        leadRecord = insertRes.rows[0];
      }

      await db.query(
        `INSERT INTO public.audit_logs (
           organization_id, user_id, action, resource_type, resource_id, details
         ) VALUES ($1, $2, 'LEAD_SAVED_MANUAL', 'LEAD', $3, $4)`,
        [
          session.organizationId,
          session.userId,
          leadRecord.id,
          JSON.stringify({
            customerName: customerFullName,
            phone: telecomCompliance.maskPhone(normalizedPhone),
            agentId,
            saveOnly: true,
          }),
        ]
      );

      return NextResponse.json({
        success: true,
        savedOnly: true,
        message: 'Customer contact saved to pipeline successfully without dispatching a call.',
        lead: leadRecord,
      });
    }

    // 2c. Suppression / DND list: never dial a suppressed or DNC number
    const suppression = await complianceService.getSuppressionBlock(session.organizationId, normalizedPhone);
    if (suppression) {
      await db.query(
        `INSERT INTO public.audit_logs (organization_id, user_id, action, resource_type, resource_id, details)
         VALUES ($1, $2, 'CALL_DISPATCH_BLOCKED', 'CALL', $3, $4)`,
        [
          session.organizationId,
          session.userId,
          agentId,
          JSON.stringify({ reason: suppression.code, recipientPhone: telecomCompliance.maskPhone(normalizedPhone) }),
        ]
      );
      return NextResponse.json(
        { error: suppression.reason, code: suppression.code, message: suppression.reason },
        { status: 422 }
      );
    }

    // 3. Postpaid Calling Access Verification (₹0 balance NEVER blocks calling)
    const access = await billingService.verifyCallingAccess(session.organizationId);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason || 'Calling access suspended due to overdue invoice' },
        { status: 403 }
      );
    }

    const orgRes = await db.query(
      `SELECT name, display_name, industry FROM public.organizations WHERE id = $1`,
      [session.organizationId]
    );
    const org = orgRes.rows[0];

    // 3b. Server-Side Regulatory Calling Time Policy (TASK 3)
    // Centrally managed TRAI / TCCCPR 2018 schedule validation. Ordinary users cannot bypass.
    const scheduleValidation = telecomCompliance.validateDispatchSchedule({
      callCategory: 'PROMOTIONAL',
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
            callCategory: 'PROMOTIONAL',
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

    // 4. Dispatch Call via voice engine
    const bolnaAgentId = agent.bolna_agent_id;
    if (!bolnaAgentId) {
      return NextResponse.json(
        { error: 'Agent is not synchronized with the voice calling engine yet' },
        { status: 400 }
      );
    }

    const dispatchRequestedAt = new Date();
    const providerRequestStartedAt = new Date();

    const dispatchRes = await bolnaService.dispatchCall({
      agentId: bolnaAgentId,
      recipientPhone: normalizedPhone,
      leadName: customerFullName,
      userData: {
        lead_id: leadId,
        lead_name: customerFullName,
        customer_name: customerFullName,
        company,
        location,
        project_name: projectName,
        requirement,
        notes,
        preferred_language: preferredLanguage,
        ...dynamicVariables,
      },
      organizationId: session.organizationId,
      bypassCallingHours: process.env.ALLOW_DEV_TEST_CALLS === 'true',
    });

    const providerResponseReceivedAt = new Date();
    const dispatchAcceptedAt = new Date();
    const processingDurationSeconds = Math.max(
      0,
      Math.round((providerResponseReceivedAt.getTime() - dispatchRequestedAt.getTime()) / 1000)
    );

    // 4b. Resolve or provision lead record if not supplied
    let resolvedLeadId = leadId || null;
    if (normalizedPhone) {
      try {
        const existingLead = await db.query(
          `SELECT id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
          [session.organizationId, normalizedPhone]
        );
        const leadMeta = {
          company,
          location,
          projectName,
          requirement,
          notes,
          preferredLanguage,
          agentId,
          agentName: agent.name,
          executionId: dispatchRes.executionId,
          createdVia: callType === 'CAMPAIGN' ? 'CAMPAIGN_DISPATCH' : 'SINGLE_CUSTOMER_DISPATCH',
        };
        const dynVars = {
          ...dynamicVariables,
          company,
          location,
          projectName,
          requirement,
          preferredLanguage,
        };

        if (existingLead.rowCount && existingLead.rowCount > 0) {
          resolvedLeadId = existingLead.rows[0].id;
          await db.query(
            `UPDATE public.leads SET
               full_name = CASE WHEN $1 != 'Direct Contact' THEN $1 ELSE full_name END,
               company = COALESCE($2, company),
               location = COALESCE($3, location),
               notes = COALESCE($4, notes),
               status = 'CONTACTED',
               call_attempts = call_attempts + 1,
               last_dispatched_at = NOW(),
               metadata = COALESCE(metadata, '{}'::jsonb) || $5::jsonb,
               dynamic_variables = COALESCE(dynamic_variables, '{}'::jsonb) || $6::jsonb,
               updated_at = NOW()
             WHERE id = $7`,
            [
              customerFullName,
              company,
              location,
              notes,
              JSON.stringify(leadMeta),
              JSON.stringify(dynVars),
              resolvedLeadId,
            ]
          );
        } else {
          const newLead = await db.query(
            `INSERT INTO public.leads (
               organization_id, full_name, phone_e164, status, qualification_status, lead_temperature,
               company, location, notes, source, call_attempts, last_dispatched_at, dynamic_variables, metadata
             ) VALUES ($1, $2, $3, 'CONTACTED', 'UNQUALIFIED', 'UNCLASSIFIED', $4, $5, $6, $7, 1, NOW(), $8::jsonb, $9::jsonb)
             RETURNING id`,
            [
              session.organizationId,
              customerFullName,
              normalizedPhone,
              company,
              location,
              notes,
              callType === 'CAMPAIGN' ? 'CAMPAIGN' : 'SINGLE_CUSTOMER',
              JSON.stringify(dynVars),
              JSON.stringify(leadMeta),
            ]
          );
          resolvedLeadId = newLead.rows[0]?.id || null;
        }
      } catch {
        // Non-blocking
      }
    }

    // 5. Insert call record with call_type, billing clock, and sync_status
    const initialTransferDest = agent.transfer_enabled && agent.transfer_destination ? agent.transfer_destination : null;
    const initialTransferStatus = agent.transfer_enabled ? 'NOT_REQUESTED' : null;

    const callRes = await db.query(
      `INSERT INTO public.call_records (
         organization_id, user_id, agent_id, lead_id, provider_execution_id, bolna_execution_id,
         direction, call_type, status, sync_status, recipient_phone, caller_phone,
         start_time, dispatch_requested_at, provider_request_started_at,
         provider_response_received_at, dispatch_accepted_at, processing_duration_seconds,
         billing_status, rate_per_minute, transfer_destination, transfer_status
       ) VALUES ($1, $2, $3, $4, $5, $5, 'OUTBOUND', $14, 'INITIATED', 'PENDING', $6, '+91-INDIACALLING', NOW(), $7, $8, $9, $10, $11, 'IN_PROGRESS', ${CUSTOMER_RATE_PER_MIN}, $12, $13)
       RETURNING *`,
      [
        session.organizationId,
        session.userId,
        agentId,
        resolvedLeadId,
        dispatchRes.executionId,
        normalizedPhone,
        dispatchRequestedAt,
        providerRequestStartedAt,
        providerResponseReceivedAt,
        dispatchAcceptedAt,
        processingDurationSeconds,
        initialTransferDest,
        initialTransferStatus,
        callType || 'DIRECT',
      ]
    );

    // 6. Log permitted call audit event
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
          callType: callType || 'DIRECT',
          status: 'INITIATED',
        }),
      ]
    );

    return NextResponse.json({
      success: true,
      message: 'Call dispatched successfully',
      call: callRes.rows[0],
      executionId: dispatchRes.executionId,
    });
  } catch (error: any) {
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/calls/dispatch',
        method: request.method,
        category: 'TELEPHONY',
        errorCode: 'CALL_DISPATCH_ERROR',
        message: error.message || 'Failed to dispatch call',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to dispatch call', correlationId },
      { status: statusCode }
    );
  }
}
