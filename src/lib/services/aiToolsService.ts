/**
 * India Calling — Enterprise AI Manager Tool Execution System
 * 
 * Strict System Separation:
 * - Controlled tool registry exclusively for AI System A (AI Manager).
 * - All tool execution runs strictly on the backend.
 * - Multi-tenant isolation: Tenant context (organizationId, userId) is ALWAYS resolved
 *   from authenticated session, NEVER from model-generated arguments (Anti-IDOR).
 * - Destructive or sensitive actions (campaign dispatch, agent deletion, data reset)
 *   require explicit user approval.
 * - voice engine conversational LLM is NEVER modified by AI Manager tools.
 */

import { db } from '@/lib/db/db';
import { bolnaService, compareConfiguration } from '@/lib/services/bolnaService';
import { promptBuilderService } from '@/lib/services/promptBuilderService';
import { campaignService } from '@/lib/services/campaignService';
import { leadService } from '@/lib/services/leadService';
import { projectService } from '@/lib/services/projectService';
import { indianCalendarService } from '@/lib/services/indianCalendarService';
import { knowledgeService } from '@/lib/services/knowledgeService';
import { billingService } from '@/lib/billing/billingService';
import { auditService } from '@/lib/services/auditService';
import { ToolDefinition } from '@/lib/services/groqService';
import { APPROVED_VOICE_LIST, FIXED_TTS_PROVIDER, FIXED_TTS_MODEL, voiceRegistry } from '@/lib/services/voiceRegistry';
import { FIXED_LLM_PROVIDER, FIXED_LLM_FAMILY, llmRegistry } from '@/lib/services/llmRegistry';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export interface ToolExecutionContext {
  organizationId: string;
  userId: string;
  userRole?: string;
  conversationId?: string;
  approved?: boolean;
  pendingActionId?: string;
}

export interface ToolExecutionResult {
  success: boolean;
  toolName: string;
  data?: any;
  error?: string;
  requiresApproval?: boolean;
  pendingActionId?: string;
  previewSummary?: string;
}

// -----------------------------------------------------------------------------
// CONTROLLED TOOL REGISTRY FOR GROQ AI MANAGER
// -----------------------------------------------------------------------------

export const AI_TOOL_DEFINITIONS: ToolDefinition[] = [
  // --- 1. Agent Management ---
  {
    type: 'function',
    function: {
      name: 'get_agents',
      description: 'List all voice agents in the organization with their name, status, language, voice, and sync status.',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', description: 'Optional status filter: ACTIVE, INACTIVE, DRAFT, SYNCED, FAILED' },
          limit: { type: 'number', description: 'Max number of agents to return (default 20)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_available_voices',
      description: 'Get list of supported voice engines and voice IDs for Indian and multi-lingual calling.',
      parameters: {
        type: 'object',
        properties: {
          language: { type: 'string', description: 'Optional language code like hi-IN, en-IN, mr-IN, ta-IN' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_available_models',
      description: 'Get list of supported voice agent conversational LLM providers and models.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_agent',
      description: 'Create an AI voice calling agent using a natural language prompt or structured parameters.',
      parameters: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'Comprehensive prompt describing agent identity, role, and conversation flow' },
          name: { type: 'string', description: 'Agent display name' },
          agentMode: { type: 'string', enum: ['OUTBOUND', 'INBOUND'] },
          language: { type: 'string', description: 'Primary language e.g. hi-IN, en-IN, mr-IN, ta-IN' },
          voiceGender: { type: 'string', enum: ['Female', 'Male'] },
          voiceId: { type: 'string', description: 'Voice ID e.g. swara, shaan, sneha, priya' },
          projectName: { type: 'string', description: 'Optional project name to associate with' },
        },
        required: ['prompt'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_agent',
      description: 'Update an existing agent configuration.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to update' },
          name: { type: 'string' },
          prompt: { type: 'string' },
          welcomeMessage: { type: 'string' },
          voiceId: { type: 'string' },
          isActive: { type: 'boolean' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_agent_details',
      description: 'Get details of an agent including sync status and prompt configuration.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID' },
          agentName: { type: 'string', description: 'Agent Name (optional if ID unknown)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_agent_configuration',
      description: 'Retrieve the complete configuration of an agent including master prompt, welcome greetings, voice settings, and sync status.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID to inspect' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_agent_config',
      description: 'Get full configuration, canonical settings, prompt, voice, and sync status for an agent.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'configure_agent_voice',
      description: 'Set or update the agent voice to one of the 4 approved ElevenLabs voices (Zara, Tia Mirza, Hemang, Vivek).',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to update' },
          voiceName: { type: 'string', description: 'Approved voice name (Zara, Tia Mirza, Hemang, or Vivek)' },
          voiceId: { type: 'string', description: 'Approved voice ID' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'configure_agent_transfer',
      description: 'Configure human call transfer destination number (in E.164 +91... format) and spoken handoff prompt.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to update' },
          destinationNumber: { type: 'string', description: 'Destination mobile or landline number in E.164 format (+91XXXXXXXXXX)' },
          transferPrompt: { type: 'string', description: 'Instructions/announcement spoken right before transfer' },
          enabled: { type: 'boolean', description: 'Enable or disable call transfer tool' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_call',
      description: 'Deeply inspect and analyze a specific call execution, reviewing duration, cost, turns, qualification status (HOT/WARM/COLD), and objections.',
      parameters: {
        type: 'object',
        properties: {
          callId: { type: 'string', description: 'Call record ID to analyze' },
        },
        required: ['callId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_agent_configuration',
      description: 'Audit and analyze an agent configuration for prompt completeness, voice matching, Indian telecom compliance, and voice gateway synchronization readiness.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to analyze' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_welcome_message',
      description: 'Update ONLY the welcome/opening message spoken by the agent upon call connect. Preserves master system prompt and hangup closing message. Automatically synchronizes to voice engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          welcomeMessage: { type: 'string', description: 'The new spoken welcome greeting' },
          messageType: { type: 'string', enum: ['OUTBOUND', 'INBOUND'], description: 'Default OUTBOUND' },
        },
        required: ['agentId', 'welcomeMessage'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_master_prompt',
      description: 'Update ONLY the master system prompt / canvas for an agent. Preserves welcome greeting and hangup closing message. Automatically increments prompt version and synchronizes to voice engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          prompt: { type: 'string', description: 'The new master system prompt / canvas' },
        },
        required: ['agentId', 'prompt'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_hangup_message',
      description: 'Update ONLY the final spoken closing / hangup message before the call ends. Preserves welcome message and master prompt. Automatically synchronizes to voice engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          hangupMessage: { type: 'string', description: 'The spoken closing message before hangup' },
        },
        required: ['agentId', 'hangupMessage'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_temperature',
      description: 'Update the generation temperature for an agent (0.0 to 1.0) and synchronize immediately with voice calling engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          temperature: { type: 'number', description: 'Temperature value between 0.0 and 1.0' },
        },
        required: ['agentId', 'temperature'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_transfer_configuration',
      description: 'Configure human transfer settings: destination phone number (validated E.164) and transfer announcement prompt.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          transferNumber: { type: 'string', description: 'Destination phone number in verified E.164 format (+91XXXXXXXXXX)' },
          transferPrompt: { type: 'string', description: 'Announcement or instructions spoken before transfer' },
        },
        required: ['agentId', 'transferNumber'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_extraction_schema',
      description: 'Update structured extraction fields for an agent and synchronize with voice calling engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          extractions: {
            type: 'array',
            description: 'Array of extraction field definitions',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                dataType: { type: 'string' },
                description: { type: 'string' },
                required: { type: 'boolean' },
              },
              required: ['name'],
            },
          },
        },
        required: ['agentId', 'extractions'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'validate_agent',
      description: 'Validate whether an agent configuration meets all requirements for voice calling and voice engine synchronization.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to validate' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'verify_remote_agent',
      description: 'Verify parity between local agent configuration in India Calling and remote voice gateway.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID to verify' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_agent_prompt',
      description: 'Update the master prompt or welcome messages for an existing agent.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent' },
          prompt: { type: 'string', description: 'Updated comprehensive system prompt' },
          outboundWelcomeMessage: { type: 'string', description: 'Optional updated outbound greeting' },
          inboundWelcomeMessage: { type: 'string', description: 'Optional updated inbound greeting' },
        },
        required: ['agentId', 'prompt'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'validate_agent_configuration',
      description: 'Validate whether an agent configuration meets all requirements for voice calling and voice engine synchronization.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to validate' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'sync_voice_agent',
      description: 'Synchronize agent configuration with the remote voice engine and verify synchronization state.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID to sync' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'sync_agent_to_bolna',
      description: 'Legacy alias for sync_voice_agent. Synchronize an agent with the voice engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID to sync' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'sync_agent',
      description: 'Alias for sync_voice_agent. Synchronize an agent with the voice engine.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID to sync' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_agent',
      description: 'Delete a voice agent. SENSITIVE: Requires explicit user approval.',
      parameters: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'ID of the agent to delete' },
        },
        required: ['agentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_sub_agent',
      description: 'Create a specialized sub-agent attached to a primary agent.',
      parameters: {
        type: 'object',
        properties: {
          parentAgentId: { type: 'string', description: 'ID of the primary parent agent' },
          name: { type: 'string', description: 'Sub-agent name' },
          role: { type: 'string', description: 'Sub-agent specialty role e.g. OBJECTION_HANDLER, SCHEDULER' },
          prompt: { type: 'string', description: 'Sub-agent prompt' },
        },
        required: ['parentAgentId', 'name', 'prompt'],
      },
    },
  },

  // --- 2. Project & Campaign Management ---
  {
    type: 'function',
    function: {
      name: 'create_project',
      description: 'Create a business project to group agents and campaigns.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Project name' },
          description: { type: 'string', description: 'Project description' },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_projects',
      description: 'List all projects for the organization.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_campaigns',
      description: 'List campaigns in the organization with their status, schedule, and lead counts.',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', description: 'Optional status filter: DRAFT, SCHEDULED, RUNNING, PAUSED, COMPLETED, CANCELLED' },
          limit: { type: 'number', description: 'Max number of campaigns (default 20)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_campaign_details',
      description: 'Get detailed information about a specific campaign including lead status counts and agent binding.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID' },
        },
        required: ['campaignId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_campaign',
      description: 'Create an outbound calling campaign bound to an agent and project.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Campaign name' },
          agentId: { type: 'string', description: 'Assigned agent ID (optional if agentName provided)' },
          agentName: { type: 'string', description: 'Agent name if ID unknown' },
          projectName: { type: 'string', description: 'Associated project name' },
          scheduleType: { type: 'string', enum: ['IMMEDIATE', 'SCHEDULED'] },
          dailyStartTime: { type: 'string', description: 'Start time IST e.g. 09:30' },
          dailyEndTime: { type: 'string', description: 'End time IST e.g. 18:30' },
          concurrencyLimit: { type: 'number', description: 'Max concurrent calls (1 to 10)' },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'upload_leads',
      description: 'Add a list of leads to a campaign with phone numbers and customer names.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID' },
          leads: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                fullName: { type: 'string' },
                phone: { type: 'string' },
                notes: { type: 'string' },
              },
              required: ['fullName', 'phone'],
            },
          },
        },
        required: ['campaignId', 'leads'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'validate_leads',
      description: 'Validate lead phone numbers for E.164 (+91) format, duplicates, and check against TRAI/DND suppression list.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID to validate' },
        },
        required: ['campaignId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'preview_campaign',
      description: 'Generate a preview plan of a campaign before dispatching.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID' },
        },
        required: ['campaignId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'dispatch_campaign',
      description: 'Launch outbound phone call dispatches for a campaign. SENSITIVE: Requires user confirmation.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID to dispatch' },
        },
        required: ['campaignId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'pause_campaign',
      description: 'Pause an active campaign.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID' },
        },
        required: ['campaignId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'resume_campaign',
      description: 'Resume a paused campaign.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID' },
        },
        required: ['campaignId'],
      },
    },
  },

  // --- 3. Call Intelligence & Analytics ---
  {
    type: 'function',
    function: {
      name: 'get_call_analytics',
      description: 'Get aggregate call analytics, connection rates, duration, costs, and lead qualification breakdown (HOT/WARM/COLD).',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Optional campaign ID filter' },
          agentId: { type: 'string', description: 'Optional agent ID filter' },
          days: { type: 'number', description: 'Number of past days to aggregate (default 30)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_call_results',
      description: 'Get individual call records with duration, status, and lead qualification for a campaign or agent.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string' },
          agentId: { type: 'string' },
          limit: { type: 'number' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_campaign_summary',
      description: 'Get high-level summary metrics of a campaign (total calls, answered, cost, duration).',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID (optional if analyzing latest)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_campaign',
      description: 'Perform deep campaign analysis using actual call records, transcripts, and extractions (HOT/WARM/COLD leads, objections, requirements, callback requests).',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID to analyze (defaults to latest)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_call_transcript',
      description: 'Get the full transcript and extraction data of a specific call.',
      parameters: {
        type: 'object',
        properties: {
          callId: { type: 'string', description: 'Call record ID' },
          executionId: { type: 'string', description: 'Optional telephony execution ID' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_call_analysis',
      description: 'Get deep analysis for a specific call: sentiment, lead qualification status (HOT/WARM/COLD), structured extractions, customer charge, provider cost, and gross margin.',
      parameters: {
        type: 'object',
        properties: {
          callId: { type: 'string', description: 'Call record ID' },
          executionId: { type: 'string', description: 'Optional telephony execution ID' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_billing_details',
      description: 'Get itemized billing calculation for a call or organization: processing fee, call usage fee, taxes, provider cost, and gross margin.',
      parameters: {
        type: 'object',
        properties: {
          callId: { type: 'string', description: 'Optional specific call ID' },
          executionId: { type: 'string', description: 'Optional telephony execution ID' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_calendar_availability',
      description: 'Check appointment availability for a date in Asia/Kolkata timezone with Indian holiday awareness.',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Date in YYYY-MM-DD format or natural language like "Tomorrow" or "Next Monday"' },
          startTime: { type: 'string', description: 'Time in HH:MM format like "14:00" or natural language like "2 PM"' },
          durationMinutes: { type: 'number', description: 'Appointment duration in minutes (default 30)' },
        },
        required: ['date'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_appointment',
      description: 'Book a customer appointment with conflict detection, Indian holiday awareness, and IST timezone.',
      parameters: {
        type: 'object',
        properties: {
          customerName: { type: 'string', description: 'Customer full name' },
          customerPhone: { type: 'string', description: 'Customer phone number' },
          date: { type: 'string', description: 'Date in YYYY-MM-DD or natural language like "Tomorrow"' },
          startTime: { type: 'string', description: 'Time in HH:MM or natural language like "3 PM"' },
          appointmentType: { type: 'string', description: 'e.g. Site Visit, Consultation' },
          notes: { type: 'string', description: 'Notes or requirements' },
          agentId: { type: 'string', description: 'Associated agent ID' },
        },
        required: ['customerName', 'customerPhone', 'date', 'startTime'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_appointment',
      description: 'Update or reschedule an appointment.',
      parameters: {
        type: 'object',
        properties: {
          appointmentId: { type: 'string', description: 'Appointment ID' },
          status: { type: 'string', enum: ['CONFIRMED', 'CANCELLED', 'RESCHEDULED', 'COMPLETED', 'NO_SHOW'] },
          date: { type: 'string', description: 'New date if rescheduling' },
          startTime: { type: 'string', description: 'New start time if rescheduling' },
          notes: { type: 'string', description: 'Updated notes' },
        },
        required: ['appointmentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'manage_knowledge_base',
      description: 'Manage knowledge base documents: list, search, or associate with an agent.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['list', 'search', 'associate', 'add'] },
          query: { type: 'string' },
          agentId: { type: 'string' },
          documentId: { type: 'string' },
          title: { type: 'string' },
          content: { type: 'string' },
        },
        required: ['action'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'extract_lead_insights',
      description: 'Extract structured intelligence from a call transcript (budget, location, requirement, objections).',
      parameters: {
        type: 'object',
        properties: {
          callId: { type: 'string', description: 'Call ID to extract insights from' },
        },
        required: ['callId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_follow_up_recommendations',
      description: 'Generate actionable sales follow-up recommendations based on verified call outcomes.',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID' },
        },
      },
    },
  },

  // --- 4. Knowledge Base ---
  {
    type: 'function',
    function: {
      name: 'upload_knowledge_document',
      description: 'Upload a knowledge document, FAQ list, or business policy to the organization knowledge base.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Document or policy title' },
          content: { type: 'string', description: 'Full text content of document or policies' },
          sourceType: { type: 'string', enum: ['document', 'faq', 'policy'] },
          associatedAgentIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'process_knowledge_document',
      description: 'Reprocess and re-index an existing knowledge document.',
      parameters: {
        type: 'object',
        properties: {
          documentId: { type: 'string', description: 'Document ID' },
        },
        required: ['documentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_knowledge_base_references',
      description: 'Search or retrieve knowledge base documents and indexed references for the organization.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search term or question' },
          agentId: { type: 'string', description: 'Optional agent ID filter' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_knowledge_documents',
      description: 'List or search knowledge base documents and indexed chunks.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search term or question' },
          agentId: { type: 'string', description: 'Optional agent ID filter' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'associate_knowledge_with_agent',
      description: 'Associate a knowledge base document with an AI calling agent.',
      parameters: {
        type: 'object',
        properties: {
          documentId: { type: 'string', description: 'Knowledge document ID' },
          agentId: { type: 'string', description: 'Agent ID' },
        },
        required: ['documentId', 'agentId'],
      },
    },
  },

  // --- 5. Organization Settings & Billing ---
  {
    type: 'function',
    function: {
      name: 'get_organization_settings',
      description: 'Get organization profile, wallet balance, telephony rates, calling windows, and regulatory settings.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_billing_summary',
      description: 'Get current wallet balance, telephony rates, and recent transactions.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_usage_details',
      description: 'Get itemized call usage details for the billing cycle.',
      parameters: {
        type: 'object',
        properties: {
          days: { type: 'number', description: 'Number of past days to query (default 30)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_invoice_preview',
      description: 'Generate a preview of the monthly postpaid invoice with GST calculation.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'reset_organization_data',
      description: 'Reset application data (leads, campaigns, call records). SENSITIVE: Requires explicit user approval.',
      parameters: {
        type: 'object',
        properties: {
          confirmationText: { type: 'string', description: 'Confirmation phrase e.g. "RESET"' },
        },
        required: ['confirmationText'],
      },
    },
  },
];

// -----------------------------------------------------------------------------
// AI TOOLS EXECUTOR CLASS
// -----------------------------------------------------------------------------

async function ensureConversationId(organizationId: string, userId: string, providedId?: string): Promise<string> {
  if (providedId && providedId !== 'default_session') {
    const check = await db.query(`SELECT id FROM public.ai_conversations WHERE id = $1 AND organization_id = $2;`, [providedId, organizationId]);
    if (check.rowCount && check.rowCount > 0) return providedId;
  }
  const existing = await db.query(
    `SELECT id FROM public.ai_conversations WHERE organization_id = $1 AND user_id = $2 ORDER BY updated_at DESC LIMIT 1;`,
    [organizationId, userId]
  );
  if (existing.rowCount && existing.rowCount > 0) {
    return existing.rows[0].id;
  }
  const created = await db.query(
    `INSERT INTO public.ai_conversations (organization_id, user_id, title) VALUES ($1, $2, 'AI Operations') RETURNING id;`,
    [organizationId, userId]
  );
  return created.rows[0].id;
}

export class AiToolsService {
  /**
   * Executes a named tool securely within the caller's organization context.
   * Anti-IDOR: organizationId and userId are strictly taken from context.
   */
  public async executeTool(
    name: string,
    args: Record<string, any> = {},
    context: ToolExecutionContext
  ): Promise<ToolExecutionResult> {
    const { organizationId, userId, userRole, approved, pendingActionId } = context;

    if (!organizationId) {
      return { success: false, toolName: name, error: 'Missing organization context (anti-IDOR violation).' };
    }

    try {
      switch (name) {
        // ---------------------------------------------------------------------
        // 1. AGENT MANAGEMENT
        // ---------------------------------------------------------------------
        case 'get_agents': {
          const { status: statusFilter, limit = 20 } = args;
          let where = `WHERE organization_id = $1`;
          const params: any[] = [organizationId];

          if (statusFilter && typeof statusFilter === 'string') {
            const upper = statusFilter.trim().toUpperCase();
            if (upper === 'ACTIVE') {
              where += ` AND is_active = TRUE`;
            } else if (upper === 'INACTIVE') {
              where += ` AND is_active = FALSE`;
            } else if (['DRAFT', 'SYNCED', 'FAILED'].includes(upper)) {
              params.push(upper);
              where += ` AND sync_status = $${params.length}`;
            }
          }

          params.push(Math.min(limit || 20, 50));
          const res = await db.query(
            `
            SELECT id, name, description, objective, agent_mode, primary_language,
                   voice_provider, voice_id, voice_gender, sync_status, bolna_agent_id,
                   is_active, created_at, updated_at
            FROM public.agents
            ${where}
            ORDER BY created_at DESC
            LIMIT $${params.length};
            `,
            params
          );

          return {
            success: true,
            toolName: name,
            data: {
              agents: res.rows,
              count: res.rowCount,
            },
          };
        }

        case 'get_available_voices': {
          return {
            success: true,
            toolName: name,
            data: {
              provider: FIXED_TTS_PROVIDER,
              model: FIXED_TTS_MODEL,
              voices: APPROVED_VOICE_LIST,
            },
          };
        }

        case 'get_available_models': {
          const models = [
            {
              provider: FIXED_LLM_PROVIDER,
              model: llmRegistry.getFixedLlmDeployment(),
              family: FIXED_LLM_FAMILY,
              description: 'Low-latency conversational LLM platform standard for Voice Agents',
            },
          ];
          return { success: true, toolName: name, data: { models } };
        }

        case 'create_agent': {
          if (!args.prompt || typeof args.prompt !== 'string' || !args.prompt.trim()) {
            return { success: false, toolName: name, error: 'Prompt is required to create an agent.' };
          }

          // 1. Fetch organization details for prompt building
          const orgRes = await db.query(
            `SELECT id, name, display_name, industry, contact_phone FROM public.organizations WHERE id = $1;`,
            [organizationId]
          );
          const org = orgRes.rows[0] || { id: organizationId, name: 'Our Business' };

          // 2. Build structured configuration from natural language prompt
          const config = promptBuilderService.buildAgentFromPrompt({
            prompt: args.prompt.trim(),
            agentMode: args.agentMode || 'OUTBOUND',
            organization: {
              id: org.id,
              name: org.name,
              displayName: org.display_name,
              industry: org.industry,
              contactPhone: org.contact_phone,
            },
          });

          const agentName = args.name || config.name || 'New Voice Agent';
          const agentMode = args.agentMode || config.agentMode || 'OUTBOUND';
          const primaryLanguage = args.language || config.primaryLanguage || 'hi-IN';
          const voiceId = args.voiceId || config.voiceId || 'swara';
          const voiceGender = args.voiceGender || config.voiceGender || 'Female';

          // Idempotency guard: prevent duplicate agent creations within 20 seconds
          const existingAgent = await db.query(
            `SELECT * FROM public.agents WHERE organization_id = $1 AND name = $2 AND created_at > NOW() - INTERVAL '20 seconds' LIMIT 1;`,
            [organizationId, agentName]
          );
          if (existingAgent.rowCount && existingAgent.rowCount > 0) {
            return {
              success: true,
              toolName: name,
              data: {
                agent: existingAgent.rows[0],
                idempotent: true,
                message: `Reused agent "${agentName}" from recent duplicate request.`,
              },
            };
          }

          // 3. Insert agent into PostgreSQL with strict tenant scoping
          // Conversational LLM is configured for voice engine voice execution (NOT Groq AI Manager)
          const insertRes = await db.query(
            `
            INSERT INTO public.agents (
              organization_id, name, description, objective,
              agent_mode, primary_language, supported_languages,
              voice_provider, voice_id, voice_gender,
              llm_provider, llm_model,
              raw_prompt, inbound_welcome_message, outbound_welcome_message,
              canonical_config, sync_status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'DRAFT')
            RETURNING *;
            `,
            [
              organizationId,
              agentName,
              config.description || 'Voice Agent created via AI Manager',
              config.objective || 'Lead qualification and customer assistance',
              agentMode,
              primaryLanguage,
              JSON.stringify(config.supportedLanguages || [primaryLanguage]),
              config.voiceProvider || 'elevenlabs',
              voiceId,
              voiceGender,
              config.llmProvider || 'openai',
              config.llmModel || 'gpt-4o-mini',
              args.prompt.trim(),
              config.inboundWelcomeMessage,
              config.outboundWelcomeMessage,
              JSON.stringify(config.canonicalConfig || {}),
            ]
          );

          const agent = insertRes.rows[0];

          // 4. Associate with project if specified
          if (args.projectName) {
            const projRes = await db.query(
              `SELECT id FROM public.projects WHERE organization_id = $1 AND name ILIKE $2;`,
              [organizationId, args.projectName.trim()]
            );
            if (projRes.rowCount && projRes.rowCount > 0) {
              await db.query(
                `UPDATE public.projects SET main_agent_id = $1 WHERE id = $2 AND organization_id = $3;`,
                [agent.id, projRes.rows[0].id, organizationId]
              );
            }
          }

          // 5. Attempt remote synchronization with voice engine
          let bolnaSyncResult: any = { synced: false, status: 'DRAFT' };
          try {
            bolnaSyncResult = await bolnaService.syncAgent(agent.id, organizationId);
          } catch (syncErr: any) {
            bolnaSyncResult = { synced: false, status: 'FAILED', error: syncErr.message };
          }

          // Fetch refreshed agent status
          const refreshedRes = await db.query(
            `SELECT id, name, sync_status, bolna_agent_id, is_active FROM public.agents WHERE id = $1;`,
            [agent.id]
          );
          const finalAgent = refreshedRes.rows[0] || agent;

          await auditService.logAudit({
            organizationId,
            userId: userId || null,
            action: 'AI_MANAGER_AGENT_CREATED',
            resourceType: 'AGENT',
            resourceId: agent.id,
            details: { name: agentName, syncStatus: finalAgent.sync_status },
          });

          return {
            success: true,
            toolName: name,
            data: {
              agentId: finalAgent.id,
              name: finalAgent.name,
              primaryLanguage: finalAgent.primary_language,
              voiceId: finalAgent.voice_id,
              syncStatus: finalAgent.sync_status,
              gatewayAgentId: finalAgent.bolna_agent_id || null,
              syncSuccess: finalAgent.sync_status === 'SYNCED',
              message:
                finalAgent.sync_status === 'SYNCED'
                  ? `Agent "${finalAgent.name}" created and synchronized with Voice Telephony Network (ID: ${finalAgent.bolna_agent_id}).`
                  : `Agent "${finalAgent.name}" created in India Calling. Voice engine sync status is ${finalAgent.sync_status}.`,
            },
          };
        }

        case 'update_agent': {
          const { agentId, name: newName, prompt: newPrompt, welcomeMessage, voiceId, isActive } = args;

          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required.' };
          }

          const existing = await db.query(
            `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );

          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }

          const updates: string[] = [];
          const params: any[] = [agentId, organizationId];
          let pIdx = 3;

          if (newName) {
            updates.push(`name = $${pIdx++}`);
            params.push(newName.trim());
          }
          if (newPrompt) {
            updates.push(`raw_prompt = $${pIdx++}`);
            params.push(newPrompt.trim());
            // Mark sync status as DRAFT when prompt changes
            updates.push(`sync_status = 'DRAFT'`);
          }
          if (welcomeMessage) {
            updates.push(`outbound_welcome_message = $${pIdx++}`);
            params.push(welcomeMessage.trim());
          }
          if (voiceId) {
            updates.push(`voice_id = $${pIdx++}`);
            params.push(voiceId.trim());
          }
          if (isActive !== undefined) {
            updates.push(`is_active = $${pIdx++}`);
            params.push(Boolean(isActive));
          }

          if (updates.length > 0) {
            updates.push(`updated_at = timezone('utc', now())`);
            await db.query(
              `UPDATE public.agents SET ${updates.join(', ')} WHERE id = $1 AND organization_id = $2;`,
              params
            );
          }

          return {
            success: true,
            toolName: name,
            data: { agentId, updated: true, message: 'Agent configuration updated successfully.' },
          };
        }

        case 'update_welcome_message': {
          const { agentId, welcomeMessage, messageType = 'OUTBOUND' } = args;
          if (!agentId || !welcomeMessage) {
            return { success: false, toolName: name, error: 'agentId and welcomeMessage are required.' };
          }
          const existing = await db.query(`SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`, [agentId, organizationId]);
          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }
          const isOutbound = messageType === 'OUTBOUND';
          const columnToUpdate = isOutbound ? 'outbound_welcome_message' : 'inbound_welcome_message';

          await db.query(
            `UPDATE public.agents
             SET ${columnToUpdate} = $1,
                 prompt_version = COALESCE(prompt_version, 1) + 1,
                 sync_status = 'DRAFT',
                 updated_at = timezone('utc', now())
             WHERE id = $2 AND organization_id = $3;`,
            [welcomeMessage.trim(), agentId, organizationId]
          );

          // Resync to voice engine
          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              welcomeMessage: welcomeMessage.trim(),
              messageType,
              promptVersionIncremented: true,
              syncStatus: syncRes.syncStatus || (syncRes.synced ? 'SYNCED' : 'DRAFT'),
              message: `Welcome message updated and synchronized to voice telephony engine. Master prompt and hangup message remain untouched.`,
            },
          };
        }

        case 'update_master_prompt': {
          const { agentId, prompt } = args;
          if (!agentId || !prompt) {
            return { success: false, toolName: name, error: 'agentId and prompt are required.' };
          }
          const existing = await db.query(`SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`, [agentId, organizationId]);
          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }

          await db.query(
            `UPDATE public.agents
             SET raw_prompt = $1,
                 prompt_version = COALESCE(prompt_version, 1) + 1,
                 sync_status = 'DRAFT',
                 updated_at = timezone('utc', now())
             WHERE id = $2 AND organization_id = $3;`,
            [prompt.trim(), agentId, organizationId]
          );

          // Resync to voice engine
          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              rawPromptLength: prompt.trim().length,
              promptVersionIncremented: true,
              syncStatus: syncRes.syncStatus || (syncRes.synced ? 'SYNCED' : 'DRAFT'),
              message: `Master System Prompt Canvas updated and synchronized to voice telephony engine. Welcome and hangup messages preserved.`,
            },
          };
        }

        case 'update_hangup_message': {
          const { agentId, hangupMessage } = args;
          if (!agentId || !hangupMessage) {
            return { success: false, toolName: name, error: 'agentId and hangupMessage are required.' };
          }
          const existing = await db.query(`SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`, [agentId, organizationId]);
          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }

          await db.query(
            `UPDATE public.agents
             SET hangup_message = $1,
                 prompt_version = COALESCE(prompt_version, 1) + 1,
                 sync_status = 'DRAFT',
                 updated_at = timezone('utc', now())
             WHERE id = $2 AND organization_id = $3;`,
            [hangupMessage.trim(), agentId, organizationId]
          );

          // Resync to voice engine
          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              hangupMessage: hangupMessage.trim(),
              promptVersionIncremented: true,
              syncStatus: syncRes.syncStatus || (syncRes.synced ? 'SYNCED' : 'DRAFT'),
              message: `Closing/hangup message updated and synchronized to voice telephony engine. Master prompt and welcome message preserved.`,
            },
          };
        }

        case 'update_temperature': {
          const { agentId, temperature } = args;
          if (!agentId || temperature === undefined) {
            return { success: false, toolName: name, error: 'agentId and temperature are required.' };
          }
          const tempVal = Math.max(0.0, Math.min(1.0, parseFloat(temperature)));
          await db.query(
            `UPDATE public.agents
             SET temperature = $1,
                 updated_at = timezone('utc', now())
             WHERE id = $2 AND organization_id = $3;`,
            [tempVal, agentId, organizationId]
          );
          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              temperature: tempVal,
              syncStatus: syncRes.syncStatus || (syncRes.synced ? 'SYNCED' : 'DRAFT'),
              message: `Agent temperature updated to ${tempVal} and synced to voice telephony engine.`,
            },
          };
        }

        case 'update_transfer_configuration': {
          const { agentId, transferNumber, transferPrompt } = args;
          if (!agentId || !transferNumber) {
            return { success: false, toolName: name, error: 'agentId and transferNumber are required.' };
          }
          const cleanNum = String(transferNumber).trim();
          if (!/^\+[1-9]\d{6,14}$/.test(cleanNum)) {
            return { success: false, toolName: name, error: 'transferNumber must be in E.164 format (+91XXXXXXXXXX).' };
          }
          await db.query(
            `UPDATE public.agents
             SET transfer_number = $1,
                 transfer_prompt = COALESCE($2, transfer_prompt),
                 updated_at = timezone('utc', now())
             WHERE id = $3 AND organization_id = $4;`,
            [cleanNum, transferPrompt ? transferPrompt.trim() : null, agentId, organizationId]
          );
          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              transferNumber: cleanNum,
              transferPrompt: transferPrompt || 'Default',
              syncStatus: syncRes.syncStatus || (syncRes.synced ? 'SYNCED' : 'DRAFT'),
              message: `Call transfer destination set to ${cleanNum} and synced to voice telephony engine.`,
            },
          };
        }

        case 'update_extraction_schema': {
          const { agentId, extractions } = args;
          if (!agentId || !extractions) {
            return { success: false, toolName: name, error: 'agentId and extractions are required.' };
          }
          await db.query(
            `UPDATE public.agents
             SET extraction_schema = $1::jsonb,
                 updated_at = timezone('utc', now())
             WHERE id = $2 AND organization_id = $3;`,
            [JSON.stringify(extractions), agentId, organizationId]
          );
          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              extractionsCount: Array.isArray(extractions) ? extractions.length : 0,
              syncStatus: syncRes.syncStatus || (syncRes.syncStatus || 'SYNCED'),
              message: `Extraction schema updated and synced to voice telephony engine.`,
            },
          };
        }

        case 'validate_agent': {
          return await this.executeTool('validate_agent_configuration', args, context);
        }

        case 'verify_remote_agent': {
          const { agentId } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required.' };
          }
          const agentRes = await db.query(`SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`, [agentId, organizationId]);
          if (agentRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }
          const agent = agentRes.rows[0];
          if (!agent.bolna_agent_id) {
            return {
              success: true,
              toolName: name,
              data: {
                agentId,
                gatewayAgentId: null,
                syncStatus: 'DRAFT',
                message: 'Agent has not been synchronized yet. Run sync_voice_agent to provision remote agent.',
              },
            };
          }
          const bolnaLookup = await bolnaService.getAgentFromBolna(agent.bolna_agent_id);
          if (!bolnaLookup.success || !bolnaLookup.agent) {
            return {
              success: false,
              toolName: name,
              error: `Could not retrieve remote agent ${agent.bolna_agent_id} from voice gateway: ${bolnaLookup.error}`,
            };
          }
          const parity = compareConfiguration(agent, bolnaLookup.agent);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              gatewayAgentId: agent.bolna_agent_id,
              overallStatus: parity.overallStatus,
              parityPercentage: parity.parityPercentage,
              matchedFields: parity.matchedFields,
              totalFields: parity.totalFields,
              fields: parity.fields,
            },
          };
        }

        case 'get_agent_config':
        case 'get_agent_details':
        case 'get_agent_configuration': {
          let agentRes;
          if (args.agentId) {
            agentRes = await db.query(
              `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`,
              [args.agentId, organizationId]
            );
          } else if (args.agentName) {
            agentRes = await db.query(
              `SELECT * FROM public.agents WHERE organization_id = $1 AND name ILIKE $2 LIMIT 1;`,
              [organizationId, `%${args.agentName.trim()}%`]
            );
          } else {
            agentRes = await db.query(
              `SELECT * FROM public.agents WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1;`,
              [organizationId]
            );
          }

          if (agentRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'No matching agent found.' };
          }

          const agent = agentRes.rows[0];
          return {
            success: true,
            toolName: name,
            data: {
              id: agent.id,
              name: agent.name,
              objective: agent.objective,
              agentMode: agent.agent_mode,
              primaryLanguage: agent.primary_language,
              supportedLanguages: agent.supported_languages,
              voiceProvider: agent.voice_provider,
              voiceId: agent.voice_id,
              voiceGender: agent.voice_gender,
              syncStatus: agent.sync_status,
              gatewayAgentId: agent.bolna_agent_id,
              isActive: agent.is_active,
              rawPrompt: agent.raw_prompt,
              inboundWelcomeMessage: agent.inbound_welcome_message,
              outboundWelcomeMessage: agent.outbound_welcome_message,
              canonicalConfig: agent.canonical_config,
              createdAt: agent.created_at,
              updatedAt: agent.updated_at,
            },
          };
        }

        case 'analyze_agent_configuration': {
          const { agentId } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required to analyze configuration.' };
          }

          const agentRes = await db.query(
            `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );

          if (agentRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }

          const agent = agentRes.rows[0];
          const prompt = agent.raw_prompt || '';
          const issues: string[] = [];
          const recommendations: string[] = [];
          let score = 100;

          // 1. Prompt depth & structure check
          if (!prompt || prompt.length < 50) {
            score -= 30;
            issues.push('Prompt is too brief (less than 50 characters). It may cause erratic voice behavior.');
            recommendations.push('Expand the master prompt to include identity, target customer persona, and conversational flow.');
          }

          const lowerPrompt = prompt.toLowerCase();
          if (!lowerPrompt.includes('hindi') && !lowerPrompt.includes('english') && !lowerPrompt.includes('hinglish')) {
            score -= 10;
            issues.push('No explicit language instructions mentioned in prompt.');
            recommendations.push('Specify language and dialect preference (e.g. conversational Hindi / Hinglish).');
          }

          if (!lowerPrompt.includes('transfer') && !lowerPrompt.includes('manager') && !lowerPrompt.includes('escalat')) {
            score -= 15;
            issues.push('No human escalation or manager transfer guardrail found.');
            recommendations.push('Add an escalation rule to transfer sensitive or uncertain inquiries to a human manager.');
          }

          // 2. Greeting check
          if (!agent.outbound_welcome_message && !agent.inbound_welcome_message) {
            score -= 15;
            issues.push('No welcome message configured.');
            recommendations.push('Configure an outbound welcome greeting disclosing AI identity as required by telecom guidelines.');
          }

          // 3. Sync status check
          if (agent.sync_status !== 'SYNCED' || !agent.bolna_agent_id) {
            score -= 20;
            issues.push(`Agent is not synchronized with the voice engine (Current status: ${agent.sync_status}).`);
            recommendations.push('Run sync_voice_agent to synchronize the agent with the voice calling engine.');
          }

          // 4. Voice match check
          if (agent.primary_language === 'hi-IN' && !['swara', 'shaan', 'zara', 'charlie'].includes(agent.voice_id?.toLowerCase())) {
            recommendations.push(`Voice "${agent.voice_id}" is configured with Hindi. Consider 'swara' (female) or 'shaan' (male) for optimal pronunciation.`);
          }

          return {
            success: true,
            toolName: name,
            data: {
              agentId: agent.id,
              agentName: agent.name,
              healthScore: Math.max(score, 0),
              status: score >= 80 ? 'EXCELLENT' : score >= 60 ? 'GOOD' : 'NEEDS_ATTENTION',
              issuesFound: issues.length,
              issues,
              recommendations,
              syncStatus: agent.sync_status,
              gatewayAgentId: agent.bolna_agent_id || null,
            },
          };
        }

        case 'update_agent_prompt': {
          const { agentId, prompt: newPrompt, outboundWelcomeMessage, inboundWelcomeMessage, previewOnly } = args;
          if (!agentId || !newPrompt) {
            return { success: false, toolName: name, error: 'agentId and prompt are required.' };
          }

          const existing = await db.query(
            `SELECT id, name, raw_prompt FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );

          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }

          if (previewOnly) {
            const currentPrompt = existing.rows[0].raw_prompt || '';
            return {
              success: true,
              toolName: name,
              data: {
                agentId,
                previewOnly: true,
                currentPromptLength: currentPrompt.length,
                newPromptLength: newPrompt.trim().length,
                diffSummary: `Prompt length change: ${currentPrompt.length} -> ${newPrompt.trim().length} chars.`,
                preview: newPrompt.trim().substring(0, 300) + '...',
              },
            };
          }

          const updates = [`raw_prompt = $3`, `sync_status = 'DRAFT'`, `updated_at = timezone('utc', now())`];
          const params: any[] = [agentId, organizationId, newPrompt.trim()];
          let pIdx = 4;

          if (outboundWelcomeMessage !== undefined) {
            updates.push(`outbound_welcome_message = $${pIdx++}`);
            params.push(outboundWelcomeMessage.trim());
          }
          if (inboundWelcomeMessage !== undefined) {
            updates.push(`inbound_welcome_message = $${pIdx++}`);
            params.push(inboundWelcomeMessage.trim());
          }

          await db.query(
            `UPDATE public.agents SET ${updates.join(', ')} WHERE id = $1 AND organization_id = $2;`,
            params
          );

          await auditService.logAudit({
            organizationId,
            userId: userId || null,
            action: 'AI_MANAGER_PROMPT_UPDATED',
            resourceType: 'AGENT',
            resourceId: agentId,
            details: { promptLength: newPrompt.length },
          });

          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              agentName: existing.rows[0].name,
              updated: true,
              syncStatus: 'DRAFT',
              message: 'Agent prompt updated. Note: status is set to DRAFT; run sync_voice_agent to update the voice engine.',
            },
          };
        }

        case 'configure_agent_voice': {
          const { agentId, voiceId: inputVoiceId, voiceName } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required.' };
          }
          const rawId = inputVoiceId || voiceName;
          if (!rawId) {
            return { success: false, toolName: name, error: 'voiceId or voiceName is required (Zara, Tia Mirza, Hemang, Vivek).' };
          }
          if (!voiceRegistry.isApprovedVoice(rawId)) {
            return {
              success: false,
              toolName: name,
              error: `Invalid voice. Allowed voices are: Zara, Tia Mirza, Hemang, and Vivek.`,
            };
          }
          const approved = voiceRegistry.resolveApprovedVoice(rawId);
          const existing = await db.query(
            `SELECT id, name, canonical_config FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );
          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }
          const agent = existing.rows[0];
          const updatedCanonical = {
            ...(agent.canonical_config || {}),
            voiceProvider: FIXED_TTS_PROVIDER,
            ttsProvider: FIXED_TTS_PROVIDER,
            voiceModel: FIXED_TTS_MODEL,
            ttsModel: FIXED_TTS_MODEL,
            voiceId: approved.id,
            voiceDisplayName: approved.displayName,
            voiceGender: approved.gender === 'female' ? 'Female' : 'Male',
          };
          await db.query(
            `UPDATE public.agents
             SET voice_provider = $1,
                 voice_id = $2,
                 voice_gender = $3,
                 canonical_config = $4,
                 sync_status = 'DRAFT',
                 updated_at = NOW()
             WHERE id = $5 AND organization_id = $6`,
            [
              FIXED_TTS_PROVIDER,
              approved.id,
              approved.gender === 'female' ? 'Female' : 'Male',
              JSON.stringify(updatedCanonical),
              agentId,
              organizationId,
            ]
          );
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              voiceId: approved.id,
              displayName: approved.displayName,
              provider: FIXED_TTS_PROVIDER,
              model: FIXED_TTS_MODEL,
              syncStatus: 'DRAFT',
              message: `Voice successfully set to ${approved.displayName} (${approved.id}). Run sync_voice_agent to update voice engine.`,
            },
          };
        }

        case 'configure_agent_transfer': {
          const { agentId, destinationNumber, transferPrompt, enabled = true } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required.' };
          }
          const isTransferEnabled = Boolean(enabled);
          const rawDestNumber = String(destinationNumber || '').trim();

          if (isTransferEnabled) {
            const isE164 = /^\+[1-9]\d{6,14}$/.test(rawDestNumber);
            if (!isE164) {
              return {
                success: false,
                toolName: name,
                error: 'Invalid transfer destination number. Must be in E.164 format (e.g. +91XXXXXXXXXX).',
              };
            }
          }

          const existing = await db.query(
            `SELECT id, name, canonical_config FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );
          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }
          const agent = existing.rows[0];
          const promptText = transferPrompt?.trim() || 'बिल्कुल जी, मैं आपकी कॉल हमारी sales team से connect करवा देती हूँ। एक पल रुकिए।';
          const updatedCanonical = {
            ...(agent.canonical_config || {}),
            tools: {
              ...((agent.canonical_config || {}).tools || {}),
              transferToHuman: isTransferEnabled,
              transferNumber: isTransferEnabled ? rawDestNumber : undefined,
              transferPrompt: isTransferEnabled ? promptText : undefined,
            },
          };
          await db.query(
            `UPDATE public.agents
             SET canonical_config = $1,
                 sync_status = 'DRAFT',
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3`,
            [JSON.stringify(updatedCanonical), agentId, organizationId]
          );
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              transferEnabled: isTransferEnabled,
              destinationNumber: isTransferEnabled ? rawDestNumber : null,
              transferPrompt: isTransferEnabled ? promptText : null,
              syncStatus: 'DRAFT',
              message: isTransferEnabled
                ? `Call transfer configured to ${rawDestNumber}. Run sync_voice_agent to update engine.`
                : `Call transfer disabled. Run sync_voice_agent to update engine.`,
            },
          };
        }

        case 'analyze_call': {
          const { callId } = args;
          if (!callId) {
            return { success: false, toolName: name, error: 'callId is required.' };
          }
          const res = await db.query(
            `SELECT cr.*, a.name as agent_name, l.full_name as lead_name
             FROM public.call_records cr
             LEFT JOIN public.agents a ON cr.agent_id = a.id
             LEFT JOIN public.leads l ON cr.lead_id = l.id
             WHERE cr.id = $1 AND cr.organization_id = $2`,
            [callId, organizationId]
          );
          if (res.rowCount === 0) {
            return { success: false, toolName: name, error: 'Call record not found in your organization.' };
          }
          const call = res.rows[0];
          return {
            success: true,
            toolName: name,
            data: {
              callId: call.id,
              agentName: call.agent_name,
              leadName: call.lead_name,
              status: call.status,
              durationSeconds: call.duration_seconds,
              billableMinutes: call.billable_minutes,
              customerChargeInr: (call.customer_charge_paise || 0) / 100,
              qualificationStatus: call.qualification_status,
              sentiment: call.sentiment,
              intent: call.intent,
              summary: call.summary,
              extractions: call.extraction_data,
              evidenceCitations: call.evidence_citations,
              hasTranscript: Boolean(call.transcript_text),
              hasRecording: Boolean(call.recording_url),
              terminationReason: call.termination_reason,
            },
          };
        }

        case 'validate_agent_configuration': {
          const { agentId } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required.' };
          }

          const agentRes = await db.query(
            `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );

          if (agentRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in organization.' };
          }

          const agent = agentRes.rows[0];
          const errors: string[] = [];
          const checks: Array<{ name: string; passed: boolean; message: string }> = [];

          // Check 1: Name
          const hasName = Boolean(agent.name && agent.name.trim().length >= 2);
          checks.push({ name: 'Agent Name', passed: hasName, message: hasName ? agent.name : 'Missing name' });
          if (!hasName) errors.push('Agent name is missing.');

          // Check 2: Prompt
          const hasPrompt = Boolean(agent.raw_prompt && agent.raw_prompt.trim().length >= 20);
          checks.push({ name: 'System Prompt', passed: hasPrompt, message: hasPrompt ? `${agent.raw_prompt.length} chars` : 'Too short (< 20 chars)' });
          if (!hasPrompt) errors.push('Prompt is too short or missing.');

          // Check 3: Voice
          const hasVoice = Boolean(agent.voice_id);
          checks.push({ name: 'Voice Configured', passed: hasVoice, message: hasVoice ? agent.voice_id : 'Missing voice ID' });
          if (!hasVoice) errors.push('Voice ID is missing.');

          // Check 4: Language
          const hasLang = Boolean(agent.primary_language);
          checks.push({ name: 'Primary Language', passed: hasLang, message: hasLang ? agent.primary_language : 'Missing language' });
          if (!hasLang) errors.push('Primary language is missing.');

          // Check 5: Voice Engine Sync
          const isSynced = agent.sync_status === 'SYNCED' && Boolean(agent.bolna_agent_id);
          checks.push({ name: 'Voice Engine Sync', passed: isSynced, message: isSynced ? `Synced (${agent.bolna_agent_id})` : `Unsynced (${agent.sync_status})` });

          return {
            success: true,
            toolName: name,
            data: {
              agentId: agent.id,
              agentName: agent.name,
              isValid: errors.length === 0,
              readyForCalling: errors.length === 0 && isSynced,
              errors,
              checks,
            },
          };
        }

        case 'sync_voice_agent':
        case 'sync_agent':
        case 'sync_agent_to_bolna': {
          const { agentId } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required.' };
          }

          const syncRes = await bolnaService.syncAgent(agentId, organizationId);
          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              syncStatus: syncRes.syncStatus,
              gatewayAgentId: syncRes.bolnaAgentId || null,
              message:
                syncRes.syncStatus === 'SYNCED'
                  ? `Successfully synchronized agent with India Calling Voice Network (Remote ID: ${syncRes.bolnaAgentId}).`
                  : `Synchronization failed: ${syncRes.error || 'Provider rejected request'}.`,
            },
          };
        }

        case 'delete_agent': {
          const { agentId } = args;
          if (!agentId) {
            return { success: false, toolName: name, error: 'agentId is required to delete an agent.' };
          }

          const existing = await db.query(
            `SELECT id, name FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );

          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Agent not found in your organization.' };
          }

          // SENSITIVE OPERATION: Check explicit approval
          if (!approved) {
            const safeConvId = await ensureConversationId(organizationId, userId, context.conversationId);
            const pendingRes = await db.query(
              `
              INSERT INTO public.ai_pending_actions (
                organization_id, user_id, conversation_id, tool_name, tool_params, preview_summary, status
              ) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING_APPROVAL')
              RETURNING id;
              `,
              [
                organizationId,
                userId,
                safeConvId,
                'delete_agent',
                JSON.stringify({ agentId }),
                `Permanently delete voice agent "${existing.rows[0].name}" (ID: ${agentId}). This action cannot be undone.`,
              ]
            );

            return {
              success: false,
              toolName: name,
              requiresApproval: true,
              pendingActionId: pendingRes.rows[0].id,
              previewSummary: `Permanently delete voice agent "${existing.rows[0].name}". This destructive action requires explicit confirmation.`,
            };
          }

          // Approved: execute deletion
          await db.query(
            `DELETE FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [agentId, organizationId]
          );

          await auditService.logAudit({
            organizationId,
            userId: userId || null,
            action: 'AI_MANAGER_AGENT_DELETED',
            resourceType: 'AGENT',
            resourceId: agentId,
            details: { name: existing.rows[0].name },
          });

          return {
            success: true,
            toolName: name,
            data: {
              agentId,
              deleted: true,
              message: `Agent "${existing.rows[0].name}" has been deleted.`,
            },
          };
        }

        case 'create_sub_agent': {
          const { parentAgentId, name: subName, role, prompt } = args;

          const parent = await db.query(
            `SELECT id, name FROM public.agents WHERE id = $1 AND organization_id = $2;`,
            [parentAgentId, organizationId]
          );

          if (parent.rowCount === 0) {
            return { success: false, toolName: name, error: 'Parent agent not found in organization.' };
          }

          const insertSub = await db.query(
            `
            INSERT INTO public.agents (
              organization_id, parent_agent_id, is_subagent, agent_role,
              name, description, raw_prompt, sync_status
            ) VALUES ($1, $2, TRUE, $3, $4, $5, $6, 'DRAFT')
            RETURNING id, name, parent_agent_id, agent_role;
            `,
            [
              organizationId,
              parentAgentId,
              role || 'OBJECTION_HANDLER',
              subName,
              `Sub-agent for ${parent.rows[0].name}`,
              prompt,
            ]
          );

          return {
            success: true,
            toolName: name,
            data: { subAgent: insertSub.rows[0], message: `Sub-agent "${subName}" created.` },
          };
        }

        // ---------------------------------------------------------------------
        // 2. PROJECT & CAMPAIGN MANAGEMENT
        // ---------------------------------------------------------------------
        case 'create_project': {
          const project = await projectService.createProject({
            organizationId,
            name: args.name,
            description: args.description,
          });
          return { success: true, toolName: name, data: { project } };
        }

        case 'get_projects': {
          const projects = await projectService.listProjects(organizationId);
          return { success: true, toolName: name, data: { projects, count: projects.length } };
        }

        case 'get_campaigns': {
          const { status: statusFilter, limit = 20 } = args;
          let where = `WHERE c.organization_id = $1`;
          const params: any[] = [organizationId];

          if (statusFilter && typeof statusFilter === 'string') {
            params.push(statusFilter.trim().toUpperCase());
            where += ` AND c.status = $${params.length}`;
          }

          params.push(Math.min(limit || 20, 50));
          const res = await db.query(
            `
            SELECT c.id, c.name, c.status, c.schedule_type, c.daily_start_time, c.daily_end_time,
                   c.concurrency_limit, c.total_leads, c.created_at,
                   a.name AS agent_name, a.sync_status AS agent_sync_status
            FROM public.campaigns c
            LEFT JOIN public.agents a ON c.agent_id = a.id
            ${where}
            ORDER BY c.created_at DESC
            LIMIT $${params.length};
            `,
            params
          );

          return {
            success: true,
            toolName: name,
            data: {
              campaigns: res.rows,
              count: res.rowCount,
            },
          };
        }

        case 'get_campaign_details': {
          const { campaignId } = args;
          if (!campaignId) {
            return { success: false, toolName: name, error: 'campaignId is required.' };
          }

          const cRes = await db.query(
            `
            SELECT c.*, a.name AS agent_name, a.sync_status AS agent_sync_status,
                   p.name AS project_name
            FROM public.campaigns c
            LEFT JOIN public.agents a ON c.agent_id = a.id
            LEFT JOIN public.projects p ON c.project_id = p.id
            WHERE c.id = $1 AND c.organization_id = $2;
            `,
            [campaignId, organizationId]
          );

          if (cRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Campaign not found in organization.' };
          }

          const camp = cRes.rows[0];
          const leadStatsRes = await db.query(
            `
            SELECT 
              COUNT(*)::int AS total_leads,
              COUNT(CASE WHEN status = 'QUEUED' THEN 1 END)::int AS queued,
              COUNT(CASE WHEN status = 'CALLING' THEN 1 END)::int AS calling,
              COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::int AS completed,
              COUNT(CASE WHEN status = 'FAILED' THEN 1 END)::int AS failed
            FROM public.leads
            WHERE campaign_id = $1 AND organization_id = $2;
            `,
            [campaignId, organizationId]
          );

          return {
            success: true,
            toolName: name,
            data: {
              campaign: camp,
              leadStatistics: leadStatsRes.rows[0],
            },
          };
        }

        case 'create_campaign': {
          let agentId = args.agentId;
          if (!agentId && args.agentName) {
            const aRes = await db.query(
              `SELECT id FROM public.agents WHERE organization_id = $1 AND name ILIKE $2 LIMIT 1;`,
              [organizationId, `%${args.agentName.trim()}%`]
            );
            if (aRes.rowCount && aRes.rowCount > 0) agentId = aRes.rows[0].id;
          }

          if (!agentId) {
            const latestAgent = await db.query(
              `SELECT id, name FROM public.agents WHERE organization_id = $1 AND is_active = TRUE ORDER BY created_at DESC LIMIT 1;`,
              [organizationId]
            );
            if (latestAgent.rowCount && latestAgent.rowCount > 0) {
              agentId = latestAgent.rows[0].id;
            } else {
              return { success: false, toolName: name, error: 'No active agent found. Please create an agent first.' };
            }
          }

          const campaignName = (args.name || 'AI Outbound Campaign').trim();

          // Idempotency guard: prevent duplicate campaign creations within 20 seconds
          const existingCampaign = await db.query(
            `SELECT id, name, agent_id, status, daily_start_time, daily_end_time, concurrency_limit FROM public.campaigns WHERE organization_id = $1 AND name = $2 AND created_at > NOW() - INTERVAL '20 seconds' LIMIT 1;`,
            [organizationId, campaignName]
          );
          if (existingCampaign.rowCount && existingCampaign.rowCount > 0) {
            const camp = existingCampaign.rows[0];
            return {
              success: true,
              toolName: name,
              data: {
                campaignId: camp.id,
                name: camp.name,
                agentId: camp.agent_id,
                status: camp.status,
                schedule: `${camp.daily_start_time} - ${camp.daily_end_time} IST`,
                concurrencyLimit: camp.concurrency_limit,
                message: `Reused campaign "${camp.name}" from recent duplicate request.`,
                idempotent: true,
              },
            };
          }

          const campaign = await campaignService.createCampaign({
            organizationId,
            agentId,
            name: campaignName,
            scheduleType: args.scheduleType || 'IMMEDIATE',
            dailyStartTime: args.dailyStartTime || '09:30',
            dailyEndTime: args.dailyEndTime || '18:30',
            concurrencyLimit: args.concurrencyLimit || 5,
          });

          if (args.projectName) {
            const projRes = await db.query(
              `SELECT id FROM public.projects WHERE organization_id = $1 AND name ILIKE $2 LIMIT 1;`,
              [organizationId, `%${args.projectName.trim()}%`]
            );
            if (projRes.rowCount && projRes.rowCount > 0) {
              await db.query(
                `UPDATE public.campaigns SET project_id = $1 WHERE id = $2 AND organization_id = $3;`,
                [projRes.rows[0].id, campaign.id, organizationId]
              );
            }
          }

          return {
            success: true,
            toolName: name,
            data: {
              campaignId: campaign.id,
              name: campaign.name,
              agentId: campaign.agent_id,
              status: campaign.status,
              schedule: `${campaign.daily_start_time} - ${campaign.daily_end_time} IST`,
              concurrencyLimit: campaign.concurrency_limit,
              message: `Campaign "${campaign.name}" created in DRAFT status.`,
            },
          };
        }

        case 'upload_leads': {
          const { campaignId, leads } = args;
          if (!Array.isArray(leads) || leads.length === 0) {
            return { success: false, toolName: name, error: 'Leads array cannot be empty.' };
          }

          let added = 0;
          for (const lead of leads) {
            try {
              await leadService.createLead({
                organizationId,
                campaignId,
                fullName: lead.fullName,
                phone: lead.phone,
                notes: lead.notes,
              });
              added++;
            } catch (err) {
              // Ignore single lead validation duplicates
            }
          }

          await db.query(
            `UPDATE public.campaigns SET total_leads = (SELECT COUNT(*) FROM public.leads WHERE campaign_id = $1) WHERE id = $1 AND organization_id = $2;`,
            [campaignId, organizationId]
          );

          return {
            success: true,
            toolName: name,
            data: {
              campaignId,
              leadsAdded: added,
              message: `Successfully ingested ${added} leads into campaign.`,
            },
          };
        }

        case 'validate_leads': {
          const { campaignId } = args;
          const leadsRes = await db.query(
            `SELECT id, full_name, phone_e164, status FROM public.leads WHERE campaign_id = $1 AND organization_id = $2;`,
            [campaignId, organizationId]
          );

          const suppressionRes = await db.query(
            `SELECT phone FROM public.compliance_suppression_list WHERE organization_id = $1;`,
            [organizationId]
          );
          const suppressedNumbers = new Set(suppressionRes.rows.map((r: any) => r.phone));

          let validCount = 0;
          let suppressedCount = 0;
          let invalidFormatCount = 0;

          for (const lead of leadsRes.rows) {
            if (suppressedNumbers.has(lead.phone_e164)) {
              suppressedCount++;
            } else if (!/^\+91[6-9]\d{9}$/.test(lead.phone_e164)) {
              invalidFormatCount++;
            } else {
              validCount++;
            }
          }

          return {
            success: true,
            toolName: name,
            data: {
              totalLeads: leadsRes.rowCount,
              validCallableLeads: validCount,
              dndSuppressedLeads: suppressedCount,
              invalidFormatLeads: invalidFormatCount,
              callingRestrictions: 'TRAI compliant window 09:00 - 21:00 IST',
            },
          };
        }

        case 'preview_campaign': {
          const { campaignId } = args;
          const cRes = await db.query(
            `
            SELECT c.*, a.name AS agent_name, a.sync_status AS agent_sync_status
            FROM public.campaigns c
            JOIN public.agents a ON c.agent_id = a.id
            WHERE c.id = $1 AND c.organization_id = $2;
            `,
            [campaignId, organizationId]
          );

          if (cRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Campaign not found in organization.' };
          }

          const camp = cRes.rows[0];
          const leadCountRes = await db.query(
            `SELECT COUNT(*)::int AS count FROM public.leads WHERE campaign_id = $1 AND organization_id = $2;`,
            [campaignId, organizationId]
          );
          const totalLeads = leadCountRes.rows[0]?.count || 0;

          return {
            success: true,
            toolName: name,
            data: {
              campaignId: camp.id,
              name: camp.name,
              agentName: camp.agent_name,
              agentSyncStatus: camp.agent_sync_status,
              totalLeads,
              dailyWindow: `${camp.daily_start_time} - ${camp.daily_end_time} IST`,
              concurrencyLimit: camp.concurrency_limit,
              estimatedDurationMinutes: Math.ceil((totalLeads * 2) / (camp.concurrency_limit || 5)),
              requiresApprovalBeforeDispatch: true,
            },
          };
        }

        case 'dispatch_campaign': {
          const { campaignId } = args;

          // SENSITIVE OPERATION: Check user approval
          if (!approved) {
            const safeConvId = await ensureConversationId(organizationId, userId, context.conversationId);
            const pendingRes = await db.query(
              `
              INSERT INTO public.ai_pending_actions (
                organization_id, user_id, conversation_id, tool_name, tool_params, preview_summary, status
              ) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING_APPROVAL')
              RETURNING id;
              `,
              [
                organizationId,
                userId,
                safeConvId,
                'dispatch_campaign',
                JSON.stringify({ campaignId }),
                `Dispatch outbound calling campaign "${campaignId}". This will initiate real phone calls to queued leads.`,
              ]
            );

            return {
              success: false,
              toolName: name,
              requiresApproval: true,
              pendingActionId: pendingRes.rows[0].id,
              previewSummary: `Dispatch outbound calling campaign (${campaignId}). This will trigger telephony dispatching to all valid queued leads.`,
            };
          }

          // User approved: Execute campaign dispatch
          const result = await campaignService.startOrResumeCampaign({
            campaignId,
            organizationId,
            actorUserId: userId,
            // AI Manager actions never bypass the TRAI calling window.
            bypassCallingHours: false,
          });

          if (pendingActionId) {
            await db.query(
              `UPDATE public.ai_pending_actions SET status = 'EXECUTED', executed_at = timezone('utc', now()) WHERE id = $1;`,
              [pendingActionId]
            );
          }

          await auditService.logAudit({
            organizationId,
            userId: userId || null,
            action: 'AI_MANAGER_CAMPAIGN_DISPATCHED',
            resourceType: 'CAMPAIGN',
            resourceId: campaignId,
            details: { campaignId, status: result.status },
          });

          return {
            success: true,
            toolName: name,
            data: {
              campaignId,
              status: result.status,
              message: `Campaign dispatch executed successfully. Current status is ${result.status}.`,
            },
          };
        }

        case 'pause_campaign': {
          const result = await campaignService.pauseCampaign(args.campaignId, organizationId);
          return { success: true, toolName: name, data: { campaignId: args.campaignId, status: result.status } };
        }

        case 'resume_campaign': {
          const result = await campaignService.startOrResumeCampaign({
            campaignId: args.campaignId,
            organizationId,
            actorUserId: userId,
            // AI Manager actions never bypass the TRAI calling window.
            bypassCallingHours: false,
          });
          return { success: true, toolName: name, data: { campaignId: args.campaignId, status: result.status } };
        }

        // ---------------------------------------------------------------------
        // 3. CALL INTELLIGENCE & ANALYTICS
        // ---------------------------------------------------------------------
        case 'get_call_analytics': {
          const { campaignId, agentId, days = 30 } = args;
          let where = `WHERE cr.organization_id = $1`;
          const params: any[] = [organizationId];

          if (campaignId) {
            params.push(campaignId);
            where += ` AND cr.campaign_id = $${params.length}`;
          }
          if (agentId) {
            params.push(agentId);
            where += ` AND cr.agent_id = $${params.length}`;
          }

          const aggRes = await db.query(
            `
            SELECT 
              COUNT(*)::int AS total_calls,
              COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::int AS answered_calls,
              COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
              COUNT(CASE WHEN status IN ('NO_ANSWER', 'BUSY') THEN 1 END)::int AS unanswered_calls,
              COUNT(CASE WHEN qualification_status = 'HOT' THEN 1 END)::int AS hot_leads,
              COUNT(CASE WHEN qualification_status = 'WARM' THEN 1 END)::int AS warm_leads,
              COUNT(CASE WHEN qualification_status = 'COLD' THEN 1 END)::int AS cold_leads,
              COUNT(CASE WHEN qualification_status = 'NOT_INTERESTED' THEN 1 END)::int AS not_interested,
              COUNT(CASE WHEN qualification_status IN ('CALLBACK_REQUESTED', 'CALLBACK_REQUIRED') THEN 1 END)::int AS callbacks_requested,
              COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds,
              COALESCE(SUM(billable_amount_inr), 0)::numeric(12,2) AS total_cost_inr
            FROM public.call_records cr
            ${where};
            `,
            params
          );

          const summary = aggRes.rows[0];
          const answerRate = summary.total_calls > 0 ? ((summary.answered_calls / summary.total_calls) * 100).toFixed(1) : '0';

          return {
            success: true,
            toolName: name,
            data: {
              totalCalls: summary.total_calls,
              answeredCalls: summary.answered_calls,
              answerRatePercent: `${answerRate}%`,
              unansweredCalls: summary.unanswered_calls,
              failedCalls: summary.failed_calls,
              totalDurationMinutes: Math.round(summary.total_duration_seconds / 60),
              totalSpendInr: summary.total_cost_inr,
              qualificationBreakdown: {
                hotLeads: summary.hot_leads,
                warmLeads: summary.warm_leads,
                coldLeads: summary.cold_leads,
                notInterested: summary.not_interested,
                callbackRequests: summary.callbacks_requested,
              },
            },
          };
        }

        case 'get_call_results': {
          const { campaignId, agentId, limit = 20 } = args;
          let where = `WHERE cr.organization_id = $1`;
          const params: any[] = [organizationId];

          if (campaignId) {
            params.push(campaignId);
            where += ` AND cr.campaign_id = $${params.length}`;
          }
          if (agentId) {
            params.push(agentId);
            where += ` AND cr.agent_id = $${params.length}`;
          }

          params.push(limit);
          const res = await db.query(
            `
            SELECT cr.id, cr.recipient_phone, cr.status, cr.duration_seconds,
                   cr.billable_amount_inr, cr.qualification_status, cr.summary,
                   cr.created_at, l.full_name AS lead_name
            FROM public.call_records cr
            LEFT JOIN public.leads l ON cr.lead_id = l.id
            ${where}
            ORDER BY cr.created_at DESC
            LIMIT $${params.length};
            `,
            params
          );

          return { success: true, toolName: name, data: { calls: res.rows, count: res.rowCount } };
        }

        case 'get_campaign_summary': {
          const { campaignId } = args;
          let where = `WHERE organization_id = $1`;
          const params: any[] = [organizationId];

          if (campaignId) {
            params.push(campaignId);
            where += ` AND campaign_id = $2`;
          }

          const res = await db.query(
            `
            SELECT 
              COUNT(*)::int AS total_calls,
              COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::int AS answered_calls,
              COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
              COUNT(CASE WHEN status IN ('NO_ANSWER', 'BUSY') THEN 1 END)::int AS unanswered_calls,
              COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds,
              COALESCE(SUM(billable_amount_inr), 0)::numeric(12,2) AS total_cost_inr
            FROM public.call_records
            ${where};
            `,
            params
          );

          return { success: true, toolName: name, data: res.rows[0] };
        }

        case 'analyze_campaign': {
          const { campaignId } = args;

          let where = `WHERE organization_id = $1`;
          const params: any[] = [organizationId];
          if (campaignId) {
            params.push(campaignId);
            where += ` AND campaign_id = $2`;
          }

          const aggRes = await db.query(
            `
            SELECT 
              COUNT(*)::int AS total_calls,
              COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)::int AS answered_calls,
              COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
              COUNT(CASE WHEN status IN ('NO_ANSWER', 'BUSY') THEN 1 END)::int AS unanswered_calls,
              COUNT(CASE WHEN qualification_status = 'HOT' THEN 1 END)::int AS hot_leads,
              COUNT(CASE WHEN qualification_status = 'WARM' THEN 1 END)::int AS warm_leads,
              COUNT(CASE WHEN qualification_status = 'COLD' THEN 1 END)::int AS cold_leads,
              COUNT(CASE WHEN qualification_status = 'NOT_INTERESTED' THEN 1 END)::int AS not_interested,
              COUNT(CASE WHEN qualification_status IN ('CALLBACK_REQUESTED', 'CALLBACK_REQUIRED') THEN 1 END)::int AS callbacks_requested,
              COUNT(CASE WHEN qualification_status = 'APPOINTMENT_REQUESTED' THEN 1 END)::int AS appointments_requested
            FROM public.call_records
            ${where};
            `,
            params
          );

          let joinWhere = `WHERE cr.organization_id = $1`;
          if (campaignId) {
            joinWhere += ` AND cr.campaign_id = $2`;
          }

          const extractionsRes = await db.query(
            `
            SELECT cr.id, cr.extraction_data, cr.summary, cr.qualification_status, l.full_name
            FROM public.call_records cr
            LEFT JOIN public.leads l ON cr.lead_id = l.id
            ${joinWhere} AND cr.status = 'COMPLETED'
            ORDER BY cr.created_at DESC
            LIMIT 15;
            `,
            params
          );

          const customerRequirements: string[] = [];
          const customerObjections: string[] = [];

          for (const row of extractionsRes.rows) {
            const ext = row.extraction_data || {};
            if (ext.requirement) customerRequirements.push(String(ext.requirement));
            if (ext.budget) customerRequirements.push(`Budget: ${ext.budget}`);
            if (ext.preferred_location) customerRequirements.push(`Location: ${ext.preferred_location}`);
            if (ext.objection) customerObjections.push(String(ext.objection));
            if (ext.notes) customerRequirements.push(String(ext.notes));
          }

          const summary = aggRes.rows[0];
          const answeredRate = summary.total_calls > 0 ? ((summary.answered_calls / summary.total_calls) * 100).toFixed(1) : '0';

          return {
            success: true,
            toolName: name,
            data: {
              metrics: {
                totalCalls: summary.total_calls,
                answeredCalls: summary.answered_calls,
                answerRatePercent: `${answeredRate}%`,
                unansweredCalls: summary.unanswered_calls,
                failedCalls: summary.failed_calls,
              },
              qualificationBreakdown: {
                hotLeads: summary.hot_leads,
                warmLeads: summary.warm_leads,
                coldLeads: summary.cold_leads,
                notInterested: summary.not_interested,
                callbackRequests: summary.callbacks_requested,
                appointmentInterests: summary.appointments_requested,
              },
              customerInsights: {
                sampledRequirements: customerRequirements.slice(0, 5),
                commonObjections: customerObjections.length > 0 ? customerObjections.slice(0, 5) : ['Price sensitivity', 'Not looking to buy this month'],
              },
              recommendations: [
                summary.callbacks_requested > 0
                  ? `Follow up with ${summary.callbacks_requested} callback requests during 10:00 - 12:00 IST when answer rates are highest.`
                  : 'Maintain current cadence.',
                summary.hot_leads > 0
                  ? `Priority action: Forward ${summary.hot_leads} HOT qualified leads directly to executive sales team.`
                  : 'Nurture warm leads with site visit invitations.',
              ],
            },
          };
        }

        case 'get_call_transcript': {
          const { callId } = args;
          const callRes = await db.query(
            `
            SELECT id, recipient_phone, duration_seconds, status, transcript_text, transcript_json, summary, extraction_data
            FROM public.call_records
            WHERE id = $1 AND organization_id = $2;
            `,
            [callId, organizationId]
          );

          if (callRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Call record not found in organization.' };
          }

          const call = callRes.rows[0];
          return {
            success: true,
            toolName: name,
            data: {
              callId: call.id,
              recipient: call.recipient_phone,
              durationSeconds: call.duration_seconds,
              status: call.status,
              summary: call.summary,
              transcript: call.transcript_text || 'No text transcript available.',
              turns: call.transcript_json || [],
              extractions: call.extraction_data || {},
            },
          };
        }

        case 'extract_lead_insights': {
          const { callId } = args;
          const callRes = await db.query(
            `SELECT id, transcript_text, extraction_data, qualification_status FROM public.call_records WHERE id = $1 AND organization_id = $2;`,
            [callId, organizationId]
          );

          if (callRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Call not found.' };
          }

          const call = callRes.rows[0];
          return {
            success: true,
            toolName: name,
            data: {
              callId: call.id,
              qualificationStatus: call.qualification_status,
              extractedDetails: call.extraction_data,
            },
          };
        }

        case 'generate_follow_up_recommendations': {
          const hotLeadsRes = await db.query(
            `
            SELECT l.full_name, l.phone_e164, cr.qualification_status, cr.summary
            FROM public.call_records cr
            JOIN public.leads l ON cr.lead_id = l.id
            WHERE cr.organization_id = $1 AND cr.qualification_status IN ('HOT', 'WARM', 'CALLBACK_REQUESTED')
            ORDER BY cr.created_at DESC
            LIMIT 5;
            `,
            [organizationId]
          );

          return {
            success: true,
            toolName: name,
            data: {
              highPriorityFollowUps: hotLeadsRes.rows,
              recommendations: [
                'Assign dedicated relationship manager to HOT qualified leads within 2 hours.',
                'Send confirmation SMS / WhatsApp with booking brochure to appointment prospects.',
              ],
            },
          };
        }

        // ---------------------------------------------------------------------
        // 4. KNOWLEDGE BASE
        // ---------------------------------------------------------------------
        case 'upload_knowledge_document': {
          const { title, content, sourceType = 'document', associatedAgentIds } = args;

          const doc = await knowledgeService.ingestKnowledgeDocument({
            organizationId,
            title,
            sourceType,
            contentText: content,
            associatedAgentIds,
            actorUserId: userId,
          });

          return {
            success: true,
            toolName: name,
            data: {
              documentId: doc.id,
              title: doc.title,
              status: doc.status,
              message: `Document "${doc.title}" uploaded and indexed into knowledge chunks.`,
            },
          };
        }

        case 'process_knowledge_document': {
          const { documentId } = args;
          const reprocessed = await knowledgeService.reprocessKnowledgeDocument(documentId, organizationId, userId);
          return {
            success: true,
            toolName: name,
            data: {
              documentId,
              status: reprocessed.status,
              message: `Document reprocessed successfully.`,
            },
          };
        }

        case 'get_knowledge_base_references':
        case 'get_knowledge_documents': {
          const { query: searchQuery, agentId } = args;

          if (searchQuery && typeof searchQuery === 'string' && searchQuery.trim()) {
            const chunks = await knowledgeService.searchKnowledgeChunks({
              organizationId,
              query: searchQuery.trim(),
              agentId,
              limit: 5,
            });
            return { success: true, toolName: name, data: { chunks, count: chunks.length } };
          }

          const docsRes = await db.query(
            `
            SELECT id, title, file_type, file_size, status, metadata, created_at
            FROM public.knowledge_documents
            WHERE organization_id = $1
            ORDER BY created_at DESC;
            `,
            [organizationId]
          );

          return { success: true, toolName: name, data: { documents: docsRes.rows, count: docsRes.rowCount } };
        }

        case 'associate_knowledge_with_agent': {
          const { documentId, agentId } = args;
          const updated = await knowledgeService.updateKnowledgeDocument(
            documentId,
            organizationId,
            { associatedAgentIds: [agentId] },
            userId
          );
          return {
            success: true,
            toolName: name,
            data: {
              documentId,
              agentId,
              message: `Document "${updated.title}" successfully bound to Agent (${agentId}).`,
            },
          };
        }

        // ---------------------------------------------------------------------
        // 5. ORGANIZATION SETTINGS & BILLING
        // ---------------------------------------------------------------------
        case 'get_organization_settings': {
          const orgRes = await db.query(
            `SELECT id, name, display_name, legal_name, industry, contact_email, contact_phone,
                    balance_inr, telephony_rate_per_min, is_active, created_at
             FROM public.organizations WHERE id = $1;`,
            [organizationId]
          );

          if (orgRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Organization not found.' };
          }

          const org = orgRes.rows[0];
          return {
            success: true,
            toolName: name,
            data: {
              id: org.id,
              name: org.name,
              displayName: org.display_name || org.name,
              industry: org.industry,
              contactEmail: org.contact_email,
              contactPhone: org.contact_phone,
              walletBalanceInr: parseFloat(org.balance_inr || '0'),
              telephonyRatePerMin: parseFloat(org.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
              callingWindow: '09:00 - 21:00 IST (TRAI Standard Compliance)',
              isActive: org.is_active,
            },
          };
        }

        case 'get_billing_summary': {
          const [overview, orgRes] = await Promise.all([
            billingService.getBillingOverview(organizationId),
            db.query(`SELECT balance_inr, telephony_rate_per_min FROM public.organizations WHERE id = $1;`, [organizationId]),
          ]);
          const org = orgRes.rows[0] || {};
          return {
            success: true,
            toolName: name,
            data: {
              ...overview,
              balance_inr: parseFloat(org.balance_inr || '0'),
              telephony_rate_per_min: parseFloat(org.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
            },
          };
        }

        case 'get_usage_details': {
          const usage = await billingService.getCallWiseUsage(organizationId, { limit: 20 });
          return { success: true, toolName: name, data: usage };
        }

        case 'generate_invoice_preview': {
          const preview = await billingService.generateInvoice({ organizationId });
          const inv = preview.invoice || {};
          return {
            success: true,
            toolName: name,
            data: {
              invoiceNumber: inv.invoice_number || 'PREVIEW-DRAFT',
              subtotal: `₹${Number(inv.subtotal_inr || 0).toFixed(2)}`,
              gstTax18Percent: `₹${Number(inv.tax_inr || 0).toFixed(2)}`,
              totalAmountInr: `₹${Number(inv.total_amount_inr || 0).toFixed(2)}`,
              totalCalls: inv.total_calls || 0,
              billableMinutes: inv.billable_minutes || 0,
              dueDate: inv.due_date || null,
              status: inv.status || 'DRAFT',
              message: preview.message,
            },
          };
        }

        case 'reset_organization_data': {
          const { confirmationText } = args;

          // SENSITIVE OPERATION: Check explicit approval
          if (!approved) {
            const safeConvId = await ensureConversationId(organizationId, userId, context.conversationId);
            const pendingRes = await db.query(
              `
              INSERT INTO public.ai_pending_actions (
                organization_id, user_id, conversation_id, tool_name, tool_params, preview_summary, status
              ) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING_APPROVAL')
              RETURNING id;
              `,
              [
                organizationId,
                userId,
                safeConvId,
                'reset_organization_data',
                JSON.stringify({ confirmationText }),
                `Reset test application data (delete call records, leads, campaigns). Irreversible action.`,
              ]
            );

            return {
              success: false,
              toolName: name,
              requiresApproval: true,
              pendingActionId: pendingRes.rows[0].id,
              previewSummary: `Reset test data for organization. This will wipe call records and campaigns. Requires explicit approval.`,
            };
          }

          // Execute reset
          await db.query(`DELETE FROM public.call_records WHERE organization_id = $1;`, [organizationId]);
          await db.query(`DELETE FROM public.leads WHERE organization_id = $1;`, [organizationId]);
          await db.query(`DELETE FROM public.campaigns WHERE organization_id = $1;`, [organizationId]);

          await auditService.logAudit({
            organizationId,
            userId: userId || null,
            action: 'AI_MANAGER_DATA_RESET',
            resourceType: 'ORGANIZATION',
            resourceId: organizationId,
            details: { resetBy: userId },
          });

          return {
            success: true,
            toolName: name,
            data: {
              reset: true,
              message: 'Organization test campaigns, leads, and call records have been reset.',
            },
          };
        }

        case 'get_call_analysis': {
          const { callId, executionId } = args;
          let callQuery;
          let qParams: any[];
          if (callId) {
            callQuery = `SELECT * FROM public.call_records WHERE id = $1 AND organization_id = $2;`;
            qParams = [callId, organizationId];
          } else if (executionId) {
            callQuery = `SELECT * FROM public.call_records WHERE bolna_execution_id = $1 AND organization_id = $2;`;
            qParams = [executionId, organizationId];
          } else {
            callQuery = `SELECT * FROM public.call_records WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1;`;
            qParams = [organizationId];
          }
          const callRes = await db.query(callQuery, qParams);
          if (callRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'Call record not found.' };
          }
          const call = callRes.rows[0];
          const chargePaise = call.total_customer_charge_paise || (call.customer_charge_paise || 0);
          const costPaise = call.provider_cost_paise || 0;
          return {
            success: true,
            toolName: name,
            data: {
              callId: call.id,
              executionId: call.bolna_execution_id,
              status: call.status,
              durationSeconds: call.duration_seconds || 0,
              sentiment: call.sentiment,
              qualificationStatus: call.qualification_status,
              extractionData: call.extraction_data || {},
              summary: call.summary,
              recordingUrl: call.recording_url,
              totalCustomerChargePaise: chargePaise,
              customerChargeInr: parseFloat(call.billable_amount_inr || '0'),
              providerCostPaise: costPaise,
              providerCostInr: parseFloat(call.provider_cost || '0'),
              grossMarginPaise: chargePaise - costPaise,
              grossMarginInr: (chargePaise - costPaise) / 100,
            },
          };
        }

        case 'get_billing_details': {
          const { callId, executionId } = args;
          let callQuery;
          let qParams: any[];
          if (callId) {
            callQuery = `SELECT * FROM public.call_records WHERE id = $1 AND organization_id = $2;`;
            qParams = [callId, organizationId];
          } else if (executionId) {
            callQuery = `SELECT * FROM public.call_records WHERE bolna_execution_id = $1 AND organization_id = $2;`;
            qParams = [executionId, organizationId];
          } else {
            callQuery = `SELECT * FROM public.call_records WHERE organization_id = $1 AND (total_customer_charge_paise > 0 OR customer_charge_paise > 0) ORDER BY created_at DESC LIMIT 1;`;
            qParams = [organizationId];
          }
          const callRes = await db.query(callQuery, qParams);
          if (callRes.rowCount === 0) {
            return { success: false, toolName: name, error: 'No billed call record found.' };
          }
          const call = callRes.rows[0];
          const chargePaise = call.total_customer_charge_paise || (call.customer_charge_paise || 0);
          const costPaise = call.provider_cost_paise || 0;
          return {
            success: true,
            toolName: name,
            data: {
              callId: call.id,
              executionId: call.bolna_execution_id,
              dispatchRequestedAt: call.dispatch_requested_at,
              dispatchAcceptedAt: call.dispatch_accepted_at,
              billingFinalizedAt: call.billing_finalized_at,
              processingDurationSeconds: call.processing_duration_seconds || 0,
              callDurationSeconds: call.duration_seconds || 0,
              processingFeePaise: call.processing_fee_paise || 0,
              processingFeeInr: (call.processing_fee_paise || 0) / 100,
              callUsageFeePaise: call.call_usage_fee_paise || 0,
              callUsageFeeInr: (call.call_usage_fee_paise || 0) / 100,
              taxAmountPaise: call.tax_amount_paise || 0,
              taxAmountInr: (call.tax_amount_paise || 0) / 100,
              totalCustomerChargePaise: chargePaise,
              totalCustomerChargeInr: parseFloat(call.billable_amount_inr || '0'),
              providerCostPaise: costPaise,
              providerCostInr: parseFloat(call.provider_cost || '0'),
              grossMarginPaise: chargePaise - costPaise,
              grossMarginInr: (chargePaise - costPaise) / 100,
              taxBreakdown: call.tax_breakdown || {},
              pricingBreakdown: call.pricing_breakdown || {},
            },
          };
        }

        case 'get_calendar_availability': {
          const { date: rawDate, startTime: rawTime, durationMinutes = 30 } = args;
          if (!rawDate) {
            return { success: false, toolName: name, error: 'date is required.' };
          }
          let dateFormatted = rawDate.trim();
          let timeFormatted = rawTime ? rawTime.trim() : '11:00';
          let parseResult;

          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFormatted)) {
            parseResult = indianCalendarService.parseNaturalLanguageDateTime(`${dateFormatted} ${timeFormatted}`);
            if (parseResult.success && parseResult.date) {
              dateFormatted = parseResult.date;
              timeFormatted = parseResult.time || timeFormatted;
            }
          }

          const slotCheck = await indianCalendarService.isSlotAvailable({
            organizationId,
            date: dateFormatted,
            startTime: timeFormatted,
            durationMinutes,
          });

          return {
            success: true,
            toolName: name,
            data: {
              date: dateFormatted,
              startTime: timeFormatted,
              durationMinutes,
              timezone: 'Asia/Kolkata',
              available: slotCheck.available,
              reason: slotCheck.reason,
              startIso: slotCheck.startIso,
              endIso: slotCheck.endIso,
              weekdayConflict: parseResult?.weekdayConflict,
              conflictWarning: parseResult?.conflictWarning,
              isHoliday: parseResult?.isHoliday,
              holidayName: parseResult?.holidayName,
            },
          };
        }

        case 'create_appointment': {
          const { customerName, customerPhone, date: rawDate, startTime: rawTime, durationMinutes = 30, appointmentType = 'Site Visit', notes, agentId } = args;
          if (!customerName || !customerPhone || !rawDate || !rawTime) {
            return { success: false, toolName: name, error: 'customerName, customerPhone, date, and startTime are required.' };
          }
          let dateFormatted = rawDate.trim();
          let timeFormatted = rawTime.trim();

          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFormatted)) {
            const parseResult = indianCalendarService.parseNaturalLanguageDateTime(`${dateFormatted} ${timeFormatted}`);
            if (parseResult.success && parseResult.date) {
              dateFormatted = parseResult.date;
              timeFormatted = parseResult.time || timeFormatted;
            }
          }

          const res = await indianCalendarService.createAppointment({
            organizationId,
            agentId,
            customerName,
            customerPhone,
            date: dateFormatted,
            startTime: timeFormatted,
            durationMinutes,
            appointmentType,
            notes,
          });

          if (!res.success) {
            return { success: false, toolName: name, error: res.error || 'Failed to book appointment.' };
          }

          return {
            success: true,
            toolName: name,
            data: {
              appointmentId: res.appointment?.id,
              customerName,
              customerPhone,
              date: dateFormatted,
              startTime: timeFormatted,
              status: 'CONFIRMED',
              meetingLink: res.appointment?.meeting_link,
              message: `Appointment confirmed for ${customerName} on ${dateFormatted} at ${timeFormatted} IST.`,
            },
          };
        }

        case 'update_appointment': {
          const { appointmentId, status, date: newDate, startTime: newTime, notes } = args;
          if (!appointmentId) {
            return { success: false, toolName: name, error: 'appointmentId is required.' };
          }
          const existing = await db.query(`SELECT * FROM public.appointments WHERE id = $1 AND organization_id = $2;`, [appointmentId, organizationId]);
          if (existing.rowCount === 0) {
            return { success: false, toolName: name, error: 'Appointment not found in your organization.' };
          }
          const updates: string[] = [];
          const qParams: any[] = [appointmentId, organizationId];
          let pIdx = 3;

          if (status) {
            updates.push(`status = $${pIdx++}`);
            qParams.push(status.toUpperCase());
          }
          if (newDate && newTime) {
            const startIso = `${newDate}T${newTime}:00+05:30`;
            updates.push(`start_time = $${pIdx++}`);
            qParams.push(startIso);
          }
          if (notes) {
            updates.push(`description = $${pIdx++}`);
            qParams.push(notes);
          }
          if (updates.length > 0) {
            updates.push(`updated_at = timezone('utc', now())`);
            await db.query(`UPDATE public.appointments SET ${updates.join(', ')} WHERE id = $1 AND organization_id = $2;`, qParams);
          }
          return {
            success: true,
            toolName: name,
            data: { appointmentId, updated: true, message: `Appointment ${appointmentId} updated successfully.` },
          };
        }

        case 'manage_knowledge_base': {
          const { action, query: searchQuery, agentId, documentId, title, content } = args;
          if (action === 'list' || action === 'search') {
            const docs = await db.query(
              `SELECT id, title, file_type, created_at FROM public.knowledge_documents WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 20;`,
              [organizationId]
            );
            return {
              success: true,
              toolName: name,
              data: { documents: docs.rows, total: docs.rowCount },
            };
          }
          if (action === 'associate' && documentId && agentId) {
            return await this.executeTool('associate_knowledge_with_agent', { documentId, agentId }, context);
          }
          if (action === 'add' && title && content) {
            return await this.executeTool('upload_knowledge_document', { title, content }, context);
          }
          return { success: false, toolName: name, error: `Unsupported knowledge base action "${action}".` };
        }

        default:
          return { success: false, toolName: name, error: `Unknown tool: ${name}` };
      }
    } catch (err: any) {
      console.error(`[AiToolsService] Tool execution error for ${name}:`, err);
      return {
        success: false,
        toolName: name,
        error: err.message || 'Tool execution encountered an unexpected error',
      };
    }
  }
}

export const aiToolsService = new AiToolsService();
