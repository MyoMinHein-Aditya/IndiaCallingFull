import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { leadService } from '@/lib/services/leadService';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { searchParams } = new URL(request.url);

    const status = searchParams.get('status');
    const qualificationStatus = searchParams.get('qualification') || searchParams.get('qualificationStatus');
    const temperature = searchParams.get('temperature');
    const campaignId = searchParams.get('campaignId');
    const agentId = searchParams.get('agentId');
    const consentStatus = searchParams.get('consentStatus');
    const search = searchParams.get('search');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    const result = await leadService.listLeads({
      organizationId: session.organizationId,
      status,
      qualificationStatus,
      temperature,
      campaignId,
      agentId,
      consentStatus,
      search,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      total: result.total,
      counts: result.counts,
      leads: result.leads,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/leads',
        method: request.method,
        category: 'DATABASE',
        errorCode: 'FETCH_LEADS_ERROR',
        message: error.message || 'Failed to fetch leads',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to fetch leads', correlationId },
      { status: statusCode }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_IMPORT);
    const body = await request.json().catch(() => ({}));

    // Check if body is an Excel (.xlsx / .xls) import
    const excelData = body.base64File || body.fileContent || body.excelContent || body.workbook;
    if (excelData) {
      const excelResult = await leadService.importLeadsFromWorkbook(
        session.organizationId,
        excelData,
        {
          campaignId: body.campaignId,
          confirmConsent: Boolean(body.confirmConsent),
          consentSource: body.consentSource || 'EXCEL_IMPORT_EXPLICIT_CONFIRMATION',
          skipDuplicates: body.skipDuplicates !== false,
          source: body.source || 'EXCEL_IMPORT',
        },
        session.userId
      );

      return NextResponse.json({
        success: true,
        ...excelResult,
      });
    }

    // Check if body is a CSV import
    if (body.csvContent) {
      const csvResult = await leadService.importLeadsFromCsv(
        session.organizationId,
        body.csvContent,
        {
          campaignId: body.campaignId,
          confirmConsent: Boolean(body.confirmConsent),
          consentSource: body.consentSource || 'CSV_IMPORT_EXPLICIT_CONFIRMATION',
          skipDuplicates: body.skipDuplicates !== false,
          source: body.source || 'CSV_IMPORT',
        },
        session.userId
      );

      return NextResponse.json({
        success: true,
        ...csvResult,
      });
    }

    // Check if bulk leads array
    if (Array.isArray(body.leads)) {
      const insertedLeads: any[] = [];
      const errors: any[] = [];

      for (let i = 0; i < body.leads.length; i++) {
        const item = body.leads[i];
        try {
          const lead = await leadService.createLead({
            organizationId: session.organizationId,
            fullName: item.fullName || item.full_name || 'Prospect',
            phone: item.phone || item.phone_e164,
            email: item.email || null,
            campaignId: item.campaignId || body.campaignId || null,
            status: item.status || 'NEW',
            qualificationStatus: item.qualificationStatus || item.qualification_status || 'UNQUALIFIED',
            consentStatus: body.confirmConsent ? 'CONSENT_GRANTED' : item.consentStatus || 'PENDING_CONSENT',
            consentSource: body.confirmConsent ? 'BULK_IMPORT_EXPLICIT' : null,
            source: body.source || 'BULK_API',
            notes: item.notes || null,
            customMessage: item.customMessage || item.message || null,
            dynamicVariables: item.dynamicVariables || item.dynamic_variables || {},
            metadata: item.metadata || {},
            actorUserId: session.userId,
            allowDuplicate: Boolean(body.allowDuplicate),
            reuseExisting: item.reuseExisting ?? body.reuseExisting ?? Boolean(item.campaignId || body.campaignId),
          });
          insertedLeads.push(lead);
        } catch (err: any) {
          errors.push({
            index: i,
            lead: item,
            error: err.message,
          });
        }
      }

      return NextResponse.json({
        success: true,
        insertedCount: insertedLeads.length,
        leads: insertedLeads,
        errors: errors.length > 0 ? errors : undefined,
      });
    }

    // Single lead creation
    if (!body.fullName || !body.phone) {
      return NextResponse.json(
        { error: 'fullName and phone are required' },
        { status: 400 }
      );
    }

    const lead = await leadService.createLead({
      organizationId: session.organizationId,
      fullName: body.fullName,
      phone: body.phone,
      email: body.email || null,
      campaignId: body.campaignId || null,
      status: body.status || 'NEW',
      qualificationStatus: body.qualificationStatus || 'UNQUALIFIED',
      consentStatus: body.confirmConsent ? 'CONSENT_GRANTED' : (body.consentStatus || 'PENDING_CONSENT'),
      consentSource: body.confirmConsent ? 'DIRECT_EXPLICIT' : body.consentSource || null,
      source: body.source || 'MANUAL',
      notes: body.notes || null,
      customMessage: body.customMessage || body.message || null,
      dynamicVariables: body.dynamicVariables || {},
      metadata: body.metadata || {},
      actorUserId: session.userId,
      allowDuplicate: Boolean(body.allowDuplicate),
      reuseExisting: body.reuseExisting ?? Boolean(body.campaignId),
    });

    return NextResponse.json({
      success: true,
      lead,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isClientError =
      error.message?.includes('Duplicate contact') ||
      error.message?.includes('Invalid Indian phone') ||
      error.message?.includes('required');
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : isClientError ? 400 : 500);

    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/leads',
        method: request.method,
        category: 'DATABASE',
        errorCode: isClientError ? 'LEAD_VALIDATION_ERROR' : 'SAVE_LEAD_ERROR',
        message: error.message || 'Failed to save lead',
      },
      error
    );

    return NextResponse.json(
      { error: error.message || 'Failed to save lead', correlationId },
      { status: statusCode }
    );
  }
}
