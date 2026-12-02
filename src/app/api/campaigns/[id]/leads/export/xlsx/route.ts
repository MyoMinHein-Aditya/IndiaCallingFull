import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';
import * as XLSX from 'xlsx';

/**
 * Sanitize text to prevent CSV/Excel Formula Injection (CWE-1236)
 */
function sanitizeForExcel(value: any): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_EXPORT);
    const { id: campaignId } = await params;

    // Verify campaign belongs to tenant
    const campRes = await db.query(
      `SELECT id, name, organization_id FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, session.organizationId]
    );

    if (campRes.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found or unauthorized' }, { status: 404 });
    }

    const campaign = campRes.rows[0];

    // Fetch leads and their latest call records for this campaign
    const leadsRes = await db.query(
      `SELECT 
         l.id as lead_id,
         l.full_name,
         l.phone_e164,
         l.email,
         l.company,
         l.location,
         l.lead_temperature,
         l.ai_confidence,
         l.qualification_status,
         l.recommended_next_action,
         l.follow_up_required,
         l.follow_up_status,
         l.ai_analysis,
         l.last_analyzed_call_id,
         cr.id as call_id,
         cr.created_at as call_timestamp,
         cr.duration_seconds as call_duration,
         cr.recording_url as call_recording_url
       FROM public.leads l
       LEFT JOIN public.call_records cr ON l.last_analyzed_call_id = cr.id
       WHERE l.campaign_id = $1 AND l.organization_id = $2
       ORDER BY 
         CASE l.lead_temperature 
           WHEN 'HOT' THEN 1 
           WHEN 'WARM' THEN 2 
           WHEN 'COLD' THEN 3 
           ELSE 4 
         END ASC,
         l.created_at DESC`,
      [campaignId, session.organizationId]
    );

    const formatLeadRow = (row: any) => {
      const rawAi = row.ai_analysis || {};
      const interest = rawAi.interest || {};
      const sales = rawAi.sales || {};

      // Ensure phone is safely formatted as text with leading apostrophe if needed
      const rawPhone = row.phone_e164 || '';
      const textPhone = rawPhone.startsWith('+') ? `'${rawPhone}` : rawPhone;

      return {
        'Lead ID': sanitizeForExcel(row.lead_id),
        'Customer Name': sanitizeForExcel(row.full_name),
        'Phone Number': textPhone,
        'Email': sanitizeForExcel(row.email || rawAi.customer?.email || ''),
        'Company': sanitizeForExcel(row.company || rawAi.customer?.company || ''),
        'Location': sanitizeForExcel(row.location || rawAi.customer?.location || ''),
        'Qualification Status': sanitizeForExcel(row.qualification_status || 'UNQUALIFIED'),
        'Temperature': sanitizeForExcel(row.lead_temperature || 'UNCLASSIFIED'),
        'Confidence Score': row.ai_confidence !== null ? parseFloat(row.ai_confidence).toFixed(2) : '0.00',
        'Recommended Next Action': sanitizeForExcel(row.recommended_next_action || sales.recommended_next_action || ''),
        'Follow-up Required': row.follow_up_required ? 'Yes' : 'No',
        'Follow-up Status': sanitizeForExcel(row.follow_up_status || 'PENDING'),
        'Primary Intent / Use Case': sanitizeForExcel(
          interest.primary_intent || interest.product_or_service || interest.specific_use_case || ''
        ),
        'Budget Mentioned': sanitizeForExcel(interest.budget_mentioned || interest.budget || ''),
        'Call Duration (sec)': row.call_duration || 0,
        'Call Recording Link': sanitizeForExcel(row.call_recording_url || ''),
        'Last Call Timestamp': row.call_timestamp ? new Date(row.call_timestamp).toISOString() : '',
      };
    };

    const allLeads = leadsRes.rows.map(formatLeadRow);
    const hotLeads = leadsRes.rows
      .filter((r) => r.lead_temperature === 'HOT')
      .map(formatLeadRow);
    const warmLeads = leadsRes.rows
      .filter((r) => r.lead_temperature === 'WARM')
      .map(formatLeadRow);
    const coldLeads = leadsRes.rows
      .filter((r) => r.lead_temperature === 'COLD')
      .map(formatLeadRow);

    // Summary sheet data
    const summaryData = [
      { Metric: 'Campaign ID', Value: campaign.id },
      { Metric: 'Campaign Name', Value: campaign.name },
      { Metric: 'Report Generated At', Value: new Date().toISOString() },
      { Metric: 'Total Leads in Campaign', Value: leadsRes.rows.length },
      { Metric: 'HOT Leads', Value: hotLeads.length },
      { Metric: 'WARM Leads', Value: warmLeads.length },
      { Metric: 'COLD Leads', Value: coldLeads.length },
      {
        Metric: 'UNCLASSIFIED / Pending Leads',
        Value: leadsRes.rows.filter((r) => !['HOT', 'WARM', 'COLD'].includes(r.lead_temperature)).length,
      },
      {
        Metric: 'Qualified Leads Ratio',
        Value:
          leadsRes.rows.length > 0
            ? `${(((hotLeads.length + warmLeads.length) / leadsRes.rows.length) * 100).toFixed(1)}%`
            : '0%',
      },
    ];

    // Create workbook with the 5 required sheets
    const workbook = XLSX.utils.book_new();

    const addSheet = (name: string, data: any[]) => {
      const worksheet = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{}]);
      // Set column widths for readability
      worksheet['!cols'] = [
        { wch: 15 }, // Lead ID
        { wch: 22 }, // Customer Name
        { wch: 18 }, // Phone
        { wch: 25 }, // Email
        { wch: 20 }, // Company
        { wch: 18 }, // Location
        { wch: 18 }, // Qualification
        { wch: 15 }, // Temperature
        { wch: 15 }, // Confidence
        { wch: 35 }, // Action
        { wch: 16 }, // Follow-up req
        { wch: 16 }, // Follow-up status
        { wch: 30 }, // Intent
        { wch: 18 }, // Budget
        { wch: 18 }, // Duration
        { wch: 35 }, // Recording Link
        { wch: 22 }, // Timestamp
      ];
      XLSX.utils.book_append_sheet(workbook, worksheet, name);
    };

    addSheet('All Leads', allLeads);
    addSheet('Hot Leads', hotLeads);
    addSheet('Warm Leads', warmLeads);
    addSheet('Cold Leads', coldLeads);

    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    summarySheet['!cols'] = [{ wch: 30 }, { wch: 35 }];
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const filename = `sales-leads-${campaign.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    return NextResponse.json(
      { error: error.message || 'Failed to export sales Excel report' },
      { status: 500 }
    );
  }
}
