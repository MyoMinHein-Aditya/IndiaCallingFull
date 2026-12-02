import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignImportService } from '@/lib/services/campaignImportService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const contentType = request.headers.get('content-type') || '';
    let mode = 'preview';
    let fileBuffer: Buffer | null = null;
    let fileType = 'csv';
    let columnMapping: any = null;
    let previewRows: any[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      mode = (formData.get('mode') as string) || 'preview';
      const rawMapping = formData.get('columnMapping') as string | null;
      if (rawMapping) {
        try {
          columnMapping = JSON.parse(rawMapping);
        } catch {
          // ignore
        }
      }

      if (file) {
        const arrayBuffer = await file.arrayBuffer();
        fileBuffer = Buffer.from(arrayBuffer);
        const name = file.name.toLowerCase();
        if (name.endsWith('.xlsx')) fileType = 'xlsx';
        else if (name.endsWith('.xls')) fileType = 'xls';
        else fileType = 'csv';
      }
    } else {
      const body = await request.json().catch(() => ({}));
      mode = body.mode || 'preview';
      columnMapping = body.columnMapping || null;
      previewRows = body.previewRows || [];
      fileType = body.fileType || 'csv';

      if (body.fileContent) {
        const cleanBase64 = body.fileContent.replace(/^data:[^;]+;base64,/, '').trim();
        fileBuffer = Buffer.from(cleanBase64, 'base64');
      }
    }

    // 1. Commit mode with existing previewRows
    if (mode === 'commit' && previewRows && previewRows.length > 0) {
      const result = await campaignImportService.commitImport(
        session.organizationId,
        campaignId,
        previewRows,
        session.userId
      );
      return NextResponse.json({
        success: true,
        mode: 'commit',
        ...result,
      });
    }

    // Otherwise, we need a file to process
    if (!fileBuffer || fileBuffer.length === 0) {
      return NextResponse.json(
        { error: 'No file provided for upload or preview' },
        { status: 400 }
      );
    }

    // 2. Parse file
    const { headers, rows } = campaignImportService.parseFile(fileBuffer, fileType);

    // 3. Auto-detect column mapping if not provided
    if (!columnMapping || !columnMapping.phoneCol) {
      const detected = campaignImportService.detectColumnMapping(headers);
      columnMapping = {
        ...detected,
        ...(columnMapping || {}),
      };
    }

    if (!columnMapping.phoneCol) {
      return NextResponse.json({
        success: false,
        requiresMapping: true,
        headers,
        detectedMapping: columnMapping,
        totalRows: rows.length,
        error: 'Please select which column contains the Phone Number',
      });
    }

    // 4. Generate preview
    const { summary, previewRows: generatedPreview } = await campaignImportService.generatePreview(
      session.organizationId,
      campaignId,
      rows,
      columnMapping
    );

    // If commit was requested directly with file:
    if (mode === 'commit') {
      const commitResult = await campaignImportService.commitImport(
        session.organizationId,
        campaignId,
        generatedPreview,
        session.userId
      );
      return NextResponse.json({
        success: true,
        mode: 'commit',
        summary,
        ...commitResult,
      });
    }

    // Default: return preview
    return NextResponse.json({
      success: true,
      mode: 'preview',
      headers,
      columnMapping,
      summary,
      previewRows: generatedPreview,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to process contact import' },
      { status: 500 }
    );
  }
}
