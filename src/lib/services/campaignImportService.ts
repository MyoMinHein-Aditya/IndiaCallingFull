import * as XLSX from 'xlsx';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { leadService } from './leadService';

export type ContactRowStatus =
  | 'NEW_CONTACT'
  | 'EXISTING_CONTACT'
  | 'ALREADY_IN_CAMPAIGN'
  | 'DUPLICATE_IN_FILE'
  | 'INVALID_NUMBER';

export interface ColumnMapping {
  nameCol?: string;
  phoneCol?: string;
  emailCol?: string;
  companyCol?: string;
  locationCol?: string;
}

export interface ImportPreviewRow {
  row: number;
  rawName: string;
  rawPhone: string;
  normalizedPhone: string | null;
  email: string | null;
  company: string | null;
  location: string | null;
  customVariables: Record<string, any>;
  status: ContactRowStatus;
  statusLabel: string;
  error?: string | null;
  existingLeadId?: string | null;
}

export interface ImportSummary {
  totalRows: number;
  newContacts: number;
  existingContacts: number;
  alreadyInCampaign: number;
  duplicateInFile: number;
  invalidNumbers: number;
  validRows: number;
}

export class CampaignImportService {
  /**
   * Parse raw buffer or base64 file into rows of key-value objects and detected headers.
   */
  parseFile(
    fileBufferOrBase64: Buffer | string,
    fileType: 'xlsx' | 'xls' | 'csv' | string
  ): { headers: string[]; rows: Record<string, string>[] } {
    let buffer: Buffer;
    if (Buffer.isBuffer(fileBufferOrBase64)) {
      buffer = fileBufferOrBase64;
    } else if (typeof fileBufferOrBase64 === 'string') {
      const cleanBase64 = fileBufferOrBase64.replace(/^data:[^;]+;base64,/, '').trim();
      buffer = Buffer.from(cleanBase64, 'base64');
    } else {
      throw new Error('Invalid file format: expected Buffer or Base64 string');
    }

    if (buffer.length === 0) {
      throw new Error('File buffer is empty');
    }

    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer' });
    } catch (err: any) {
      throw new Error(`Failed to parse file: ${err.message}`);
    }

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error('Workbook contains no sheets');
    }

    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) {
      throw new Error('Worksheet is empty');
    }

    const rawData = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, {
      defval: '',
      raw: false,
    });

    if (rawData.length === 0) {
      throw new Error('File contains no data rows');
    }

    // Extract headers from first non-empty row or keys of rows
    const headerSet = new Set<string>();
    rawData.forEach((row) => {
      Object.keys(row).forEach((k) => {
        const cleanK = k.trim();
        if (cleanK) headerSet.add(cleanK);
      });
    });
    const headers = Array.from(headerSet);

    // Normalize rows to clean string values
    const rows = rawData.map((row) => {
      const cleanRow: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        cleanRow[k.trim()] = String(v ?? '').trim();
      }
      return cleanRow;
    });

    return { headers, rows };
  }

  /**
   * Auto-detect best column matches based on header names.
   */
  detectColumnMapping(headers: string[]): ColumnMapping {
    const mapping: ColumnMapping = {};

    const findMatch = (patterns: RegExp[]): string | undefined => {
      for (const pattern of patterns) {
        const match = headers.find((h) => pattern.test(h.toLowerCase()));
        if (match) return match;
      }
      return undefined;
    };

    mapping.phoneCol = findMatch([
      /^(phone|phone_number|mobile|mobile_number|contact|contact_number|cell|tel|telephone)$/i,
      /(phone|mobile|contact)/i,
    ]);

    mapping.nameCol = findMatch([
      /^(name|full_name|fullname|customer_name|client_name|lead_name|prospect_name|contact_name)$/i,
      /(name|customer|client|prospect)/i,
    ]);

    mapping.emailCol = findMatch([
      /^(email|email_address|e-mail|mail)$/i,
      /(email|e-mail)/i,
    ]);

    mapping.companyCol = findMatch([
      /^(company|company_name|organization|organisation|org|business|business_name)$/i,
      /(company|organization|organisation)/i,
    ]);

    mapping.locationCol = findMatch([
      /^(location|city|address|state|region)$/i,
      /(location|city|address)/i,
    ]);

    return mapping;
  }

  /**
   * Validate, check duplicates against DB and file, and produce preview with row-level statuses.
   */
  async generatePreview(
    organizationId: string,
    campaignId: string,
    rows: Record<string, string>[],
    columnMapping: ColumnMapping
  ): Promise<{ summary: ImportSummary; previewRows: ImportPreviewRow[] }> {
    const phoneCol = columnMapping.phoneCol;
    const nameCol = columnMapping.nameCol;
    const emailCol = columnMapping.emailCol;
    const companyCol = columnMapping.companyCol;
    const locationCol = columnMapping.locationCol;

    if (!phoneCol) {
      throw new Error('Phone number column must be mapped');
    }

    // Fetch all existing contacts in the organization to check membership & duplicates in one query
    const existingLeadsRes = await db.query(
      `SELECT id, phone_e164, campaign_id, full_name 
       FROM public.leads 
       WHERE organization_id = $1`,
      [organizationId]
    );

    const orgPhoneMap = new Map<string, { id: string; campaign_id: string | null; full_name: string }>();
    for (const row of existingLeadsRes.rows) {
      if (row.phone_e164) {
        orgPhoneMap.set(row.phone_e164, row);
      }
    }

    const seenPhonesInFile = new Set<string>();
    const previewRows: ImportPreviewRow[] = [];

    let newCount = 0;
    let existingCount = 0;
    let alreadyInCampCount = 0;
    let dupInFileCount = 0;
    let invalidCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 1;
      const row = rows[i];

      const rawPhone = row[phoneCol] || '';
      const rawName = (nameCol ? row[nameCol] : '') || 'Prospect';
      const email = (emailCol ? row[emailCol] : '') || null;
      const company = (companyCol ? row[companyCol] : '') || null;
      const location = (locationCol ? row[locationCol] : '') || null;

      // Extract custom variables (any columns other than mapped ones)
      const customVars: Record<string, string> = {};
      for (const [colName, val] of Object.entries(row)) {
        if (
          colName !== phoneCol &&
          colName !== nameCol &&
          colName !== emailCol &&
          colName !== companyCol &&
          colName !== locationCol &&
          val
        ) {
          customVars[colName] = val;
        }
      }

      // Check empty phone
      if (!rawPhone.trim()) {
        invalidCount++;
        previewRows.push({
          row: rowNum,
          rawName,
          rawPhone,
          normalizedPhone: null,
          email,
          company,
          location,
          customVariables: customVars,
          status: 'INVALID_NUMBER',
          statusLabel: 'Invalid Number',
          error: 'Phone number is empty',
        });
        continue;
      }

      // Normalize phone
      let normalizedPhone: string;
      try {
        normalizedPhone = telecomCompliance.normalizeIndiaPhone(rawPhone);
      } catch (err: any) {
        invalidCount++;
        previewRows.push({
          row: rowNum,
          rawName,
          rawPhone,
          normalizedPhone: null,
          email,
          company,
          location,
          customVariables: customVars,
          status: 'INVALID_NUMBER',
          statusLabel: 'Invalid Number',
          error: err.message || 'Invalid Indian phone number',
        });
        continue;
      }

      // Duplicate in uploaded file
      if (seenPhonesInFile.has(normalizedPhone)) {
        dupInFileCount++;
        previewRows.push({
          row: rowNum,
          rawName,
          rawPhone,
          normalizedPhone,
          email,
          company,
          location,
          customVariables: customVars,
          status: 'DUPLICATE_IN_FILE',
          statusLabel: 'Duplicate in Uploaded File',
          error: `Phone appears multiple times in uploaded file`,
        });
        continue;
      }
      seenPhonesInFile.add(normalizedPhone);

      // Check DB for existing contact in organization
      const existingInOrg = orgPhoneMap.get(normalizedPhone);
      if (existingInOrg) {
        if (existingInOrg.campaign_id === campaignId) {
          alreadyInCampCount++;
          previewRows.push({
            row: rowNum,
            rawName,
            rawPhone,
            normalizedPhone,
            email,
            company,
            location,
            customVariables: customVars,
            status: 'ALREADY_IN_CAMPAIGN',
            statusLabel: 'Already in This Campaign',
            existingLeadId: existingInOrg.id,
            error: null,
          });
        } else {
          existingCount++;
          previewRows.push({
            row: rowNum,
            rawName,
            rawPhone,
            normalizedPhone,
            email,
            company,
            location,
            customVariables: customVars,
            status: 'EXISTING_CONTACT',
            statusLabel: 'Existing Contact',
            existingLeadId: existingInOrg.id,
            error: null,
          });
        }
      } else {
        newCount++;
        previewRows.push({
          row: rowNum,
          rawName,
          rawPhone,
          normalizedPhone,
          email,
          company,
          location,
          customVariables: customVars,
          status: 'NEW_CONTACT',
          statusLabel: 'New Contact',
          error: null,
        });
      }
    }

    const summary: ImportSummary = {
      totalRows: rows.length,
      newContacts: newCount,
      existingContacts: existingCount,
      alreadyInCampaign: alreadyInCampCount,
      duplicateInFile: dupInFileCount,
      invalidNumbers: invalidCount,
      validRows: newCount + existingCount,
    };

    return { summary, previewRows };
  }

  /**
   * Commit the previewed contacts into the campaign.
   * - NEW_CONTACT: creates a new contact assigned to campaign.
   * - EXISTING_CONTACT: reuses contact record and associates with campaign without duplicating master contact.
   * - ALREADY_IN_CAMPAIGN, DUPLICATE_IN_FILE, INVALID_NUMBER: skipped.
   */
  async commitImport(
    organizationId: string,
    campaignId: string,
    previewRows: ImportPreviewRow[],
    actorUserId?: string | null
  ): Promise<{
    importedCount: number;
    reusedCount: number;
    skippedCount: number;
    errors: Array<{ row: number; name: string; phone?: string; error: string }>;
  }> {
    // Verify campaign belongs to organization
    const campRes = await db.query(
      `SELECT id, name FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    if (campRes.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const campaign = campRes.rows[0];

    // Strict Campaign Limit: Maximum 100 contacts per campaign
    const currentLeadsRes = await db.query(
      `SELECT COUNT(*)::int as count FROM public.leads WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );
    const currentCount = currentLeadsRes.rows[0]?.count || 0;
    const candidatesToAdd = previewRows.filter(
      (r) => r.status === 'NEW_CONTACT' || r.status === 'EXISTING_CONTACT'
    ).length;

    if (currentCount + candidatesToAdd > 100) {
      throw new Error(
        `CAMPAIGN_LIMIT_EXCEEDED: Cannot add ${candidatesToAdd} contact(s). Campaign currently has ${currentCount} contacts. A single campaign strictly supports a maximum of 100 eligible contacts.`
      );
    }

    let importedCount = 0;
    let reusedCount = 0;
    let skippedCount = 0;
    const errors: Array<{ row: number; name: string; phone?: string; error: string }> = [];

    for (const item of previewRows) {
      if (item.status === 'INVALID_NUMBER' || item.status === 'DUPLICATE_IN_FILE') {
        skippedCount++;
        errors.push({
          row: item.row,
          name: item.rawName,
          phone: item.rawPhone,
          error: item.error || item.statusLabel,
        });
        continue;
      }

      if (item.status === 'ALREADY_IN_CAMPAIGN') {
        skippedCount++;
        continue;
      }

      if (item.status === 'EXISTING_CONTACT') {
        // Reuse existing contact without creating duplicate master contact
        try {
          const leadId = item.existingLeadId;
          if (!leadId) {
            throw new Error('Existing contact ID is missing');
          }

          const dynamicVarsJson = JSON.stringify(item.customVariables || {});
          await db.query(
            `UPDATE public.leads
             SET call_attempts = CASE WHEN campaign_id IS DISTINCT FROM $1 THEN 0 ELSE call_attempts END,
                 last_dispatched_at = CASE WHEN campaign_id IS DISTINCT FROM $1 THEN NULL ELSE last_dispatched_at END,
                 campaign_id = $1,
                 status = CASE WHEN status = 'NEW' THEN 'QUEUED' ELSE status END,
                 email = COALESCE($2, email),
                 company = COALESCE($3, company),
                 location = COALESCE($4, location),
                 dynamic_variables = CASE 
                   WHEN $5::jsonb <> '{}'::jsonb THEN dynamic_variables || $5::jsonb 
                   ELSE dynamic_variables 
                 END,
                 updated_at = NOW()
             WHERE id = $6 AND organization_id = $7`,
            [
              campaignId,
              item.email,
              item.company,
              item.location,
              dynamicVarsJson,
              leadId,
              organizationId,
            ]
          );

          await leadService.logLeadActivity({
            leadId,
            organizationId,
            activityType: 'CAMPAIGN_ASSIGNED',
            description: `Existing contact reused and associated with campaign "${campaign.name}" via file import`,
            performedBy: actorUserId,
            metadata: { campaignId, source: 'CAMPAIGN_CONTACT_IMPORT' },
          });

          reusedCount++;
        } catch (err: any) {
          errors.push({
            row: item.row,
            name: item.rawName,
            phone: item.normalizedPhone || item.rawPhone,
            error: err.message || 'Failed to associate existing contact',
          });
        }
        continue;
      }

      if (item.status === 'NEW_CONTACT') {
        try {
          const leadId = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          await db.query(
            `INSERT INTO public.leads (
               id, organization_id, campaign_id, full_name, phone_e164, email,
               company, location, status, qualification_status, consent_status,
               consent_recorded_at, consent_source, source, dynamic_variables,
               created_at, updated_at
             ) VALUES (
               $1, $2, $3, $4, $5, $6,
               $7, $8, 'QUEUED', 'UNQUALIFIED', 'CONSENT_GRANTED',
               NOW(), 'FILE_IMPORT', 'CAMPAIGN_IMPORT', $9,
               NOW(), NOW()
             )`,
            [
              leadId,
              organizationId,
              campaignId,
              item.rawName.trim(),
              item.normalizedPhone,
              item.email,
              item.company,
              item.location,
              JSON.stringify(item.customVariables || {}),
            ]
          );

          await leadService.logLeadActivity({
            leadId,
            organizationId,
            activityType: 'CREATED',
            description: `Lead created and added to campaign "${campaign.name}" via file import`,
            performedBy: actorUserId,
            metadata: { campaignId, source: 'CAMPAIGN_CONTACT_IMPORT' },
          });

          importedCount++;
        } catch (err: any) {
          errors.push({
            row: item.row,
            name: item.rawName,
            phone: item.normalizedPhone || item.rawPhone,
            error: err.message || 'Failed to create new contact',
          });
        }
      }
    }

    // Update campaign total_leads count
    await db.query(
      `UPDATE public.campaigns
       SET total_leads = (SELECT COUNT(*)::int FROM public.leads WHERE campaign_id = $1),
           updated_at = NOW()
       WHERE id = $1`,
      [campaignId]
    );

    return {
      importedCount,
      reusedCount,
      skippedCount,
      errors,
    };
  }
}

export const campaignImportService = new CampaignImportService();
