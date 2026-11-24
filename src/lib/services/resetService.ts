import { db } from '@/lib/db/db';

export interface ResetSummary {
  organizationId: string;
  organizationName: string;
  resetAt: string;
  deleted: {
    campaigns: number;
    leads: number;
    callRecords: number;
    appointments: number;
    leadNotes: number;
    leadActivities: number;
    aiConversations: number;
    aiMessages: number;
    aiPendingActions: number;
    knowledgeDocuments: number;
    knowledgeChunks: number;
    crmWebhookDeliveries: number;
    notifications: number;
    totalOperationalRecords: number;
  };
  preserved: {
    users: number;
    organizationMembers: number;
    agents: number;
    invoices: number;
    creditTransactions: number;
    webhookConfigs: number;
    complianceSettings: number;
    providerSettings: string;
  };
}

export class ResetService {
  /**
   * Reset organization operational data safely within a single transaction.
   * Preserves: users, organization identity, credentials, agents, invoices, credit ledger balances, and integration settings.
   */
  async resetOrganizationData(
    organizationId: string,
    performedByUserId: string,
    confirmationPhrase: string,
    ipAddress: string = '127.0.0.1'
  ): Promise<ResetSummary> {
    if (confirmationPhrase !== 'RESET MY ORGANIZATION DATA') {
      throw new Error('Invalid confirmation phrase. Please type "RESET MY ORGANIZATION DATA" exactly.');
    }

    // Verify organization exists
    const orgRes = await db.query(
      `SELECT id, name FROM public.organizations WHERE id = $1`,
      [organizationId]
    );
    if (orgRes.rowCount === 0) {
      throw new Error('Organization not found or unauthorized');
    }
    const organizationName = orgRes.rows[0].name;

    const summary: ResetSummary = {
      organizationId,
      organizationName,
      resetAt: new Date().toISOString(),
      deleted: {
        campaigns: 0,
        leads: 0,
        callRecords: 0,
        appointments: 0,
        leadNotes: 0,
        leadActivities: 0,
        aiConversations: 0,
        aiMessages: 0,
        aiPendingActions: 0,
        knowledgeDocuments: 0,
        knowledgeChunks: 0,
        crmWebhookDeliveries: 0,
        notifications: 0,
        totalOperationalRecords: 0,
      },
      preserved: {
        users: 0,
        organizationMembers: 0,
        agents: 0,
        invoices: 0,
        creditTransactions: 0,
        webhookConfigs: 0,
        complianceSettings: 0,
        providerSettings: 'Voice carrier and AI credentials intact and operational',
      },
    };

    await db.withTransaction(async (client) => {
      // 1. AI Manager messages, actions, and conversations
      const delAiMsgs = await client.query(
        `DELETE FROM public.ai_messages WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.aiMessages = delAiMsgs.rowCount || 0;

      const delAiActions = await client.query(
        `DELETE FROM public.ai_pending_actions WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.aiPendingActions = delAiActions.rowCount || 0;

      const delAiConvs = await client.query(
        `DELETE FROM public.ai_conversations WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.aiConversations = delAiConvs.rowCount || 0;

      // 2. Appointments
      const delAppts = await client.query(
        `DELETE FROM public.appointments WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.appointments = delAppts.rowCount || 0;

      // 3. CRM webhook delivery logs (operational event logs)
      const delWebhookDeliveries = await client.query(
        `DELETE FROM public.crm_webhook_deliveries WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.crmWebhookDeliveries = delWebhookDeliveries.rowCount || 0;

      // 4. Compliance consent records linked to leads
      await client.query(
        `DELETE FROM public.compliance_consent_records WHERE organization_id = $1`,
        [organizationId]
      );

      // 5. Lead notes & lead activities
      const delLeadNotes = await client.query(
        `DELETE FROM public.lead_notes WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.leadNotes = delLeadNotes.rowCount || 0;

      const delLeadActivities = await client.query(
        `DELETE FROM public.lead_activities WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.leadActivities = delLeadActivities.rowCount || 0;

      // 6. Dissociate call_record_id from credit_transactions to preserve ledger without FK violation
      await client.query(
        `UPDATE public.credit_transactions 
         SET call_record_id = NULL 
         WHERE organization_id = $1 AND call_record_id IS NOT NULL`,
        [organizationId]
      );

      // 7. Call records (transcripts, recordings, extractions)
      const delCallRecords = await client.query(
        `DELETE FROM public.call_records WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.callRecords = delCallRecords.rowCount || 0;

      // 8. Dissociate leads and campaigns to avoid constraint cycles
      await client.query(
        `UPDATE public.leads SET campaign_id = NULL WHERE organization_id = $1`,
        [organizationId]
      );

      // 9. Operational leads / contacts
      const delLeads = await client.query(
        `DELETE FROM public.leads WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.leads = delLeads.rowCount || 0;

      // 10. Campaigns
      const delCampaigns = await client.query(
        `DELETE FROM public.campaigns WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.campaigns = delCampaigns.rowCount || 0;

      // 11. Knowledge document chunks & documents (operational uploaded docs for testing)
      const delChunks = await client.query(
        `DELETE FROM public.knowledge_chunks WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.knowledgeChunks = delChunks.rowCount || 0;

      const delDocs = await client.query(
        `DELETE FROM public.knowledge_documents WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.knowledgeDocuments = delDocs.rowCount || 0;

      // 12. Operational notifications
      const delNotifs = await client.query(
        `DELETE FROM public.notifications WHERE organization_id = $1`,
        [organizationId]
      );
      summary.deleted.notifications = delNotifs.rowCount || 0;

      summary.deleted.totalOperationalRecords =
        summary.deleted.campaigns +
        summary.deleted.leads +
        summary.deleted.callRecords +
        summary.deleted.appointments +
        summary.deleted.leadNotes +
        summary.deleted.leadActivities +
        summary.deleted.aiConversations +
        summary.deleted.aiMessages +
        summary.deleted.aiPendingActions +
        summary.deleted.knowledgeDocuments +
        summary.deleted.knowledgeChunks +
        summary.deleted.crmWebhookDeliveries +
        summary.deleted.notifications;

      // Query preserved records for summary transparency
      const presMembers = await client.query(
        `SELECT COUNT(*)::int as c FROM public.organization_members WHERE organization_id = $1`,
        [organizationId]
      );
      summary.preserved.organizationMembers = presMembers.rows[0]?.c || 0;

      const presUsers = await client.query(
        `SELECT COUNT(DISTINCT u.id)::int as c 
         FROM public.users u 
         JOIN public.organization_members om ON u.id = om.user_id 
         WHERE om.organization_id = $1`,
        [organizationId]
      );
      summary.preserved.users = presUsers.rows[0]?.c || 0;

      const presAgents = await client.query(
        `SELECT COUNT(*)::int as c FROM public.agents WHERE organization_id = $1`,
        [organizationId]
      );
      summary.preserved.agents = presAgents.rows[0]?.c || 0;

      const presInvoices = await client.query(
        `SELECT COUNT(*)::int as c FROM public.invoices WHERE organization_id = $1`,
        [organizationId]
      );
      summary.preserved.invoices = presInvoices.rows[0]?.c || 0;

      const presLedger = await client.query(
        `SELECT COUNT(*)::int as c FROM public.credit_transactions WHERE organization_id = $1`,
        [organizationId]
      );
      summary.preserved.creditTransactions = presLedger.rows[0]?.c || 0;

      const presConfigs = await client.query(
        `SELECT COUNT(*)::int as c FROM public.crm_webhook_configs WHERE organization_id = $1`,
        [organizationId]
      );
      summary.preserved.webhookConfigs = presConfigs.rows[0]?.c || 0;

      const presCompliance = await client.query(
        `SELECT COUNT(*)::int as c FROM public.organization_compliance_settings WHERE organization_id = $1`,
        [organizationId]
      );
      summary.preserved.complianceSettings = presCompliance.rows[0]?.c || 0;

      // Security audit log entry
      const performedByUuid =
        performedByUserId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(performedByUserId)
          ? performedByUserId
          : null;

      await client.query(
        `INSERT INTO public.audit_logs (
           organization_id, user_id, action, resource_type, resource_id, details, ip_address
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          organizationId,
          performedByUuid,
          'APPLICATION_DATA_RESET',
          'ORGANIZATION',
          organizationId,
          JSON.stringify({
            deleted: summary.deleted,
            preserved: summary.preserved,
            resetAt: summary.resetAt,
          }),
          ipAddress,
        ]
      );
    });

    return summary;
  }
}

export const resetService = new ResetService();
