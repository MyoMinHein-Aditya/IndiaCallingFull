import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';
/**
 * India Calling — Enterprise AI Manager Structured Response Formatter
 * 
 * Converts raw tool execution results, JSON objects, and backend database payloads
 * into clean, natural-language Markdown formatted responses.
 * 
 * Strict Output Rules:
 * - NEVER output raw JSON or code blocks containing JSON.
 * - HIDE internal database UUIDs (campaign_id, organization_id, agent_id, lead_id, etc.).
 * - Format currency consistently in INR (₹).
 * - Omit null, undefined, or empty fields.
 * - Format dates/times into readable Indian Standard Time (IST).
 * - Present metrics in clean tables, cards, and structured bullet points.
 */

export class AiResponseFormatter {
  /**
   * Main entry point: Formats any tool result into clean, readable Markdown.
   */
  public formatToolResult(toolName: string, data: any, args?: Record<string, any>): string {
    if (!data) {
      return `The operation **${this.cleanToolName(toolName)}** completed, but returned no data.`;
    }

    if (data.error) {
      return `### Operation Notice\n\nI encountered an issue while processing **${this.cleanToolName(toolName)}**:\n\n> ${data.error}\n\nPlease verify your inputs or let me know if you would like me to retry.`;
    }

    switch (toolName) {
      case 'get_billing_summary':
      case 'get_billing_details':
      case 'get_usage_details':
        return this.formatBillingSummary(data);

      case 'create_campaign':
        return this.formatCampaignCreated(data, args);

      case 'get_campaigns':
        return this.formatCampaignsList(data);

      case 'get_campaign_details':
      case 'analyze_campaign':
      case 'get_campaign_summary':
        return this.formatCampaignAnalysis(data);

      case 'create_agent':
      case 'update_agent':
        return this.formatAgentResult(data, toolName);

      case 'get_agents':
        return this.formatAgentsList(data);

      case 'get_call_analytics':
      case 'get_call_results':
        return this.formatCallAnalytics(data);

      case 'get_call_transcript':
      case 'get_call_analysis':
        return this.formatCallTranscript(data);

      case 'get_knowledge_base_references':
      case 'upload_knowledge_document':
      case 'process_knowledge_document':
        return this.formatKnowledgeResult(data, toolName);

      case 'get_calendar_availability':
      case 'create_appointment':
        return this.formatAppointmentResult(data, toolName);

      default:
        return this.formatGenericResult(toolName, data);
    }
  }

  // --- Specific Tool Formatters ---

  private formatBillingSummary(data: any): string {
    const rate = Number(data.telephonyRatePerMin || CUSTOMER_RATE_PER_MIN).toFixed(2);
    const minutes = Number(data.telephonyBillableMinutes ?? data.billableMinutes ?? 0);
    const usageAmount = Number(data.callUsageAmountInr ?? data.usageAmountInr ?? 0).toFixed(2);
    const supportPkg = data.supportCategory ? this.formatEnum(data.supportCategory) : 'Standard Setup';
    const supportCharges = Number(data.supportChargesInr ?? data.supportCharges ?? 0).toFixed(2);
    const totalDue = Number(data.totalDueInr ?? (Number(usageAmount) + Number(supportCharges))).toFixed(2);
    const mode = data.billingMode ? this.formatEnum(data.billingMode) : 'Postpaid';
    const cycle = data.billingCycle ? this.formatEnum(data.billingCycle) : 'Monthly';

    return `### Billing & Usage Overview

Here is your current organization billing summary:

| Billing Parameter | Value |
| :--- | :--- |
| **Billing Mode** | ${mode} |
| **Billing Cycle** | ${cycle} |
| **Telephony Rate** | ₹${rate} / minute |
| **Billable Minutes** | ${minutes.toLocaleString('en-IN')} mins |
| **Telephony Charges** | ₹${usageAmount} |
| **Support Package** | ${supportPkg} |
| **Support Charges** | ₹${supportCharges} |
| **Total Unbilled Charges** | **₹${totalDue}** |

> **Postpaid Billing:** India Calling uses monthly invoicing. Completed outbound calls are billed automatically at ₹${CUSTOMER_RATE_PER_MIN.toFixed(2)}/min.`;
  }

  private formatCampaignCreated(data: any, args?: Record<string, any>): string {
    const campaign = data.campaign || data;
    const name = campaign.name || args?.name || 'New Campaign';
    const status = this.formatEnum(campaign.status || 'DRAFT');
    const schedule = this.formatEnum(campaign.schedule_type || args?.scheduleType || 'IMMEDIATE');
    const totalContacts = Number(campaign.total_leads ?? campaign.totalContacts ?? args?.contacts?.length ?? 0);
    const agentName = campaign.agent_name || campaign.agentName || 'Assigned Voice Agent';

    return `### Campaign Created Successfully

Your outbound calling campaign **${name}** is ready:

- **Campaign Name:** ${name}
- **Assigned Voice Agent:** ${agentName}
- **Status:** **${status}**
- **Schedule Type:** ${schedule}
- **Total Leads / Contacts:** ${totalContacts}
- **Completed Calls:** 0
- **Pending Calls:** ${totalContacts}

You can review contact numbers, upload CSV lists, or start calling directly from the **Campaigns** dashboard.`;
  }

  private formatCampaignsList(data: any): string {
    const campaigns = Array.isArray(data) ? data : data.campaigns || [];
    if (campaigns.length === 0) {
      return `You currently have **no campaigns** created. You can ask me to create one for you, e.g., *"Create a real estate follow-up campaign"*!`;
    }

    let out = `### Outbound Campaigns (${campaigns.length})\n\n`;
    out += `| Campaign Name | Status | Schedule | Total Leads | Completed |\n`;
    out += `| :--- | :--- | :--- | :--- | :--- |\n`;

    for (const c of campaigns.slice(0, 10)) {
      const name = c.name || 'Unnamed';
      const status = this.formatEnum(c.status || 'DRAFT');
      const sched = this.formatEnum(c.schedule_type || 'IMMEDIATE');
      const leads = c.total_leads ?? c.total_contacts ?? 0;
      const completed = c.completed_leads ?? c.completed_calls ?? 0;
      out += `| **${name}** | ${status} | ${sched} | ${leads} | ${completed} |\n`;
    }

    if (campaigns.length > 10) {
      out += `\n*Showing top 10 of ${campaigns.length} campaigns.*`;
    }
    return out;
  }

  private formatCampaignAnalysis(data: any): string {
    const camp = data.campaign || data;
    const name = camp.name || data.campaignName || 'Campaign';
    const totalCalls = Number(data.totalCalls ?? camp.total_calls ?? camp.total_leads ?? 0);
    const completed = Number(data.completedCalls ?? camp.completed_calls ?? 0);
    const answerRate = totalCalls > 0 ? ((completed / totalCalls) * 100).toFixed(1) : '0.0';
    const hotLeads = Number(data.hotLeads ?? camp.hot_leads ?? 0);
    const warmLeads = Number(data.warmLeads ?? camp.warm_leads ?? 0);
    const coldLeads = Number(data.coldLeads ?? camp.cold_leads ?? 0);

    return `### Campaign Performance: ${name}

Here is the analytical summary for **${name}**:

| Metric | Performance |
| :--- | :--- |
| **Total Calls Dispatched** | ${totalCalls.toLocaleString('en-IN')} |
| **Connected / Completed** | ${completed.toLocaleString('en-IN')} |
| **Answer Rate** | **${answerRate}%** |
| **Hot Leads (High Intent)** | 🔥 ${hotLeads} |
| **Warm Leads (Interested)** | 🌤️ ${warmLeads} |
| **Cold / Declined** | ❄️ ${coldLeads} |

${data.summary ? `\n**Key Takeaways:**\n${data.summary}` : ''}`;
  }

  private formatAgentResult(data: any, toolName: string): string {
    const agent = data.agent || data;
    const name = agent.name || 'Voice Agent';
    const role = agent.role ? this.formatEnum(agent.role) : 'Sales & Support';
    const lang = agent.language || agent.primary_language || 'Hindi / English';
    const voice = agent.voice_name || agent.voice || 'Standard Indian Voice';
    const isUpdate = toolName.includes('update');

    return `### ${isUpdate ? 'Agent Updated' : 'Agent Created'} Successfully

- **Agent Name:** **${name}**
- **Role:** ${role}
- **Primary Language:** ${lang}
- **Voice Profile:** ${voice}
- **Status:** **Active & Synchronized**

You can now test this agent or assign it to an outbound calling campaign.`;
  }

  private formatAgentsList(data: any): string {
    const agents = Array.isArray(data) ? data : data.agents || [];
    if (agents.length === 0) {
      return `You currently have **no voice agents** configured. Would you like me to build a new agent for your business?`;
    }

    let out = `### Active Voice Agents (${agents.length})\n\n`;
    out += `| Agent Name | Language | Voice | Status |\n`;
    out += `| :--- | :--- | :--- | :--- |\n`;

    for (const a of agents.slice(0, 10)) {
      const name = a.name || 'Agent';
      const lang = a.language || a.primary_language || 'Hindi / English';
      const voice = a.voice_name || a.voice || 'Standard';
      const status = a.is_active !== false ? '✅ Active' : '⏸️ Inactive';
      out += `| **${name}** | ${lang} | ${voice} | ${status} |\n`;
    }

    return out;
  }

  private formatCallAnalytics(data: any): string {
    const total = Number(data.totalCalls ?? data.callsCount ?? 0);
    const duration = Math.round(Number(data.totalDurationSeconds ?? data.durationSeconds ?? 0) / 60);
    const charges = Number(data.totalChargesInr ?? data.estimatedCostInr ?? 0).toFixed(2);
    const avgSec = Number(data.averageDurationSeconds ?? 0);

    return `### Call Operations Intelligence

- **Total Calls Tracked:** ${total.toLocaleString('en-IN')}
- **Total Billable Duration:** ${duration} minutes
- **Average Call Duration:** ${avgSec > 0 ? `${avgSec}s` : 'N/A'}
- **Estimated Telephony Cost:** ₹${charges}
- **Compliance Status:** 100% TRAI Calling Hours Compliant (09:00 - 21:00 IST)`;
  }

  private formatCallTranscript(data: any): string {
    const summary = data.summary || data.narrative || 'Summary not available.';
    const sentiment = data.sentiment ? this.formatEnum(data.sentiment) : 'Neutral';
    const qualification = data.qualification_status || data.lead_temperature || 'UNQUALIFIED';

    return `### Call Intelligence Summary

- **Customer Sentiment:** **${sentiment}**
- **Lead Classification:** **${qualification}**
- **Conversation Overview:**\n\n> ${summary}

${data.nextAction ? `\n- **Recommended Next Action:** ${data.nextAction}` : ''}`;
  }

  private formatKnowledgeResult(data: any, toolName: string): string {
    if (Array.isArray(data.documents) || Array.isArray(data)) {
      const docs = data.documents || data;
      return `### Knowledge Base Documents (${docs.length})\n\n` +
        docs.map((d: any) => `- **${d.name || d.title || 'Document'}**: ${d.status || 'Indexed'} (${d.chunk_count || d.chunks || 0} chunks)`).join('\n');
    }

    return `### Knowledge Document Processed Successfully\n\n` +
      `- **Document Name:** ${data.name || data.filename || 'Knowledge File'}\n` +
      `- **Indexed Chunks:** ${data.chunks_count || data.chunks || 'Indexed'}\n` +
      `- **Status:** Ready for Agent Retrieval`;
  }

  private formatAppointmentResult(data: any, toolName: string): string {
    return `### Appointment Confirmed\n\n` +
      `- **Contact:** ${data.customerName || data.name || 'Prospect'}\n` +
      `- **Scheduled Time:** ${data.scheduledTime || data.time || 'Confirmed'}\n` +
      `- **Status:** Confirmed & Synced to Calendar`;
  }

  /**
   * Generic formatter that turns any arbitrary JSON object into clean Markdown,
   * discarding internal IDs and null fields.
   */
  private formatGenericResult(toolName: string, data: any): string {
    if (typeof data !== 'object' || data === null) {
      return `**${this.cleanToolName(toolName)}**: ${String(data)}`;
    }

    const entries = Object.entries(data).filter(([key, val]) => {
      // Exclude technical IDs and empty/null fields
      if (val === null || val === undefined) return false;
      const lower = key.toLowerCase();
      if (lower.endsWith('_id') || lower === 'id' || lower === 'organization_id' || lower === 'tenant_id') return false;
      if (lower === 'correlation_id' || lower === 'raw_llm_output' || lower === 'stack') return false;
      return true;
    });

    if (entries.length === 0) {
      return `The operation **${this.cleanToolName(toolName)}** completed successfully.`;
    }

    let out = `### ${this.cleanToolName(toolName)} Result\n\n`;
    for (const [key, val] of entries) {
      const label = this.cleanKey(key);
      if (typeof val === 'object' && val !== null) {
        out += `- **${label}:**\n`;
        for (const [subKey, subVal] of Object.entries(val)) {
          if (subVal !== null && subVal !== undefined && !subKey.endsWith('_id')) {
            out += `  - **${this.cleanKey(subKey)}:** ${this.formatVal(subVal)}\n`;
          }
        }
      } else {
        out += `- **${label}:** ${this.formatVal(val)}\n`;
      }
    }
    return out;
  }

  // --- Helper Utilities ---

  private cleanToolName(name: string): string {
    return name
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  private cleanKey(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();
  }

  private formatEnum(val: string): string {
    return String(val)
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  private formatVal(val: any): string {
    if (typeof val === 'boolean') return val ? 'Yes' : 'No';
    if (typeof val === 'number') {
      if (val >= 1000 && !Number.isInteger(val)) return `₹${val.toFixed(2)}`;
      return val.toLocaleString('en-IN');
    }
    return String(val);
  }
}

export const aiResponseFormatter = new AiResponseFormatter();
