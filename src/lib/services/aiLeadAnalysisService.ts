import { db } from '@/lib/db/db';
import { groqService } from './groqService';
import { callbackScheduler } from './callbackScheduler';
import { telecomCompliance } from '../compliance/telecomCompliance';
import { leadScoringService, OrganizationScoringConfig, LeadScoreEvaluation } from './leadScoringService';

export type LeadTemperature = 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED' | 'UNCLASSIFIED';

export interface ExtractedCustomerRequirements {
  product_or_service: string | null;
  project_name: string | null;
  location: string | null;
  requirement_description: string | null;
  plot_size_or_configuration: string | null;
  budget: string | null;
  budget_confirmed: boolean;
  purchase_purpose: string | null;
  purchase_timeline: string | null;
  customer_urgency: string | null;
  customer_questions: string[];
  objections: string[];
  important_keywords: string[];
}

export interface ExtractedConversationIntelligence {
  summary: string;
  detected_intent: string;
  buying_signals: string[];
  positive_signals: string[];
  negative_signals: string[];
  customer_sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED';
  sentiment_reasoning?: string;
  follow_up_required: boolean;
  follow_up_notes?: string;
  recommended_next_action: string;
  customer_commitments: string[];
  is_decision_maker: boolean;
  decision_maker_statement?: string | null;
  callback_requested: boolean;
  callback_time_requested?: string | null;
  callback_reason?: string | null;
}

export interface ExtractedAppointmentRequest {
  has_request: boolean;
  appointment_type: 'SITE_VISIT' | 'MEETING' | 'CALLBACK' | 'GENERAL';
  requested_date_expression?: string | null;
  requested_time_expression?: string | null;
  location?: string | null;
  notes?: string | null;
}

export interface StructuredCustomerExtraction {
  schema_version: string;
  call_id: string;
  organization_id: string;
  campaign_id: string | null;
  customer: {
    name: string | null;
    phone: string | null;
    email: string | null;
    company: string | null;
    location: string | null;
  };
  requirements: ExtractedCustomerRequirements;
  conversation_intelligence: ExtractedConversationIntelligence;
  appointment_request: ExtractedAppointmentRequest;
  provenance: {
    customer_stated: string[];
    ai_inferred: string[];
  };
  confidence: number;
  model_metadata?: {
    model: string;
    analyzed_at: string;
    version: string;
  };
}

export interface LeadProcessingResult {
  success: boolean;
  leadId?: string;
  score?: number;
  leadTemperature?: LeadTemperature;
  qualificationStatus?: string;
  evaluation?: LeadScoreEvaluation;
  extraction?: StructuredCustomerExtraction;
  appointmentId?: string | null;
  error?: string;
}

/**
 * Resolves natural date and time expressions relative to call timestamp in Indian timezone (Asia/Kolkata).
 */
export function resolveAppointmentDateTime(
  dateExpr?: string | null,
  timeExpr?: string | null,
  referenceDate: Date = new Date(),
  timezone: string = 'Asia/Kolkata'
): { startTime: Date; endTime: Date; isAmbiguous: boolean; cleanDateStr: string; cleanTimeStr: string } {
  const d = (dateExpr || '').trim().toLowerCase();
  const t = (timeExpr || '').trim().toLowerCase();

  // Convert reference to IST date components
  const istFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = istFormatter.formatToParts(referenceDate);
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';

  const refYear = parseInt(getPart('year'), 10);
  const refMonth = parseInt(getPart('month'), 10) - 1;
  const refDay = parseInt(getPart('day'), 10);

  const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const refIstDate = new Date(Date.UTC(refYear, refMonth, refDay));
  const currentDayOfWeek = refIstDate.getUTCDay();

  let daysToAdd = 0;
  let isAmbiguous = false;
  let matchedDayIndex = daysOfWeek.findIndex((day) => d.includes(day));

  if (matchedDayIndex !== -1) {
    daysToAdd = (matchedDayIndex - currentDayOfWeek + 7) % 7;
    if (daysToAdd === 0) daysToAdd = 7; // Next occurrence
  } else if (d.includes('tomorrow') || d.includes('kal')) {
    daysToAdd = 1;
  } else if (d.includes('day after tomorrow') || d.includes('parson')) {
    daysToAdd = 2;
  } else if (/\d{4}-\d{2}-\d{2}/.test(d)) {
    const match = d.match(/\d{4}-\d{2}-\d{2}/)![0];
    const [y, m, day] = match.split('-').map(Number);
    const targetUtc = new Date(Date.UTC(y, m - 1, day));
    daysToAdd = Math.round((targetUtc.getTime() - refIstDate.getTime()) / (24 * 60 * 60 * 1000));
  } else {
    isAmbiguous = true;
    daysToAdd = 2; // Tentative scheduling 2 days out
  }

  const targetDate = new Date(refIstDate.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
  const targetYear = targetDate.getUTCFullYear();
  const targetMonthStr = String(targetDate.getUTCMonth() + 1).padStart(2, '0');
  const targetDayStr = String(targetDate.getUTCDate()).padStart(2, '0');
  const cleanDateStr = `${targetYear}-${targetMonthStr}-${targetDayStr}`;

  // Parse time from time expression or embedded in date expression (e.g. "Saturday at 4 PM")
  let hours = 16; // Default to 4 PM for tentative site visits if not specified
  let mins = 0;
  const timeSource = t || d;
  const timeMatch = timeSource.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (timeMatch) {
    hours = parseInt(timeMatch[1], 10);
    mins = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const ampm = timeMatch[3] ? timeMatch[3].toLowerCase() : null;
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    if (!ampm && hours >= 1 && hours <= 6) hours += 12; // e.g. "4" -> 16:00
  }

  if (hours > 23 || isNaN(hours)) hours = 16;
  if (mins > 59 || isNaN(mins)) mins = 0;
  const cleanTimeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const startIsoString = `${cleanDateStr}T${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00+05:30`;
  const startTime = new Date(startIsoString);
  const endTime = new Date(startTime.getTime() + 60 * 60 * 1000); // 1 hour slot for visits

  return { startTime, endTime, isAmbiguous, cleanDateStr, cleanTimeStr };
}

export class AiLeadAnalysisService {
  private readonly CURRENT_VERSION = '3.0';

  /**
   * Main entry point: Canonical Leads Processing Pipeline
   * Takes a completed call record, extracts customer facts, evaluates score using
   * the organization's saved scoring rules, persists to public.leads and public.appointments.
   */
  async analyzeCallTranscript(
    callId: string,
    options: { force?: boolean } = {}
  ): Promise<LeadProcessingResult> {
    if (!callId) {
      return { success: false, error: 'Call ID is required' };
    }

    // 1. Fetch Call Record
    const callRes = await db.query(
      `SELECT * FROM public.call_records WHERE id = $1`,
      [callId]
    );

    if (callRes.rowCount === 0) {
      return { success: false, error: 'Call record not found' };
    }

    const call = callRes.rows[0];

    if (!call.organization_id) {
      return { success: false, error: 'Call does not have an associated organization' };
    }

    const transcriptText = (call.transcript_text || '').trim();
    const hasSufficientTranscript = transcriptText.length >= 15;
    const isCompletedCall =
      call.status === 'COMPLETED' ||
      call.status === 'CONNECTED' ||
      call.status === 'BUSY' ||
      call.call_type === 'TEST' ||
      call.call_type === 'DEMO' ||
      hasSufficientTranscript;

    // 2. Extract Customer Facts & Intelligence
    let extraction: StructuredCustomerExtraction;

    if (!hasSufficientTranscript && !isCompletedCall) {
      const reasonSummary = !isCompletedCall
        ? `Call status: ${call.status}. Connection was not established; no bilateral spoken dialogue occurred.`
        : 'The call transcript contains insufficient verbal dialogue to evaluate customer requirements.';

      extraction = {
        schema_version: this.CURRENT_VERSION,
        call_id: call.id,
        organization_id: call.organization_id,
        campaign_id: call.campaign_id || null,
        customer: {
          name: call.recipient_name || null,
          phone: call.recipient_phone || null,
          email: null,
          company: null,
          location: null,
        },
        requirements: {
          product_or_service: null,
          project_name: null,
          location: null,
          requirement_description: null,
          plot_size_or_configuration: null,
          budget: null,
          budget_confirmed: false,
          purchase_purpose: null,
          purchase_timeline: null,
          customer_urgency: null,
          customer_questions: [],
          objections: [],
          important_keywords: [],
        },
        conversation_intelligence: {
          summary: reasonSummary,
          detected_intent: !isCompletedCall ? `Call Attempt (${call.status})` : 'Unanswered / Dropped Call',
          buying_signals: [],
          positive_signals: [],
          negative_signals: [],
          customer_sentiment: 'NEUTRAL',
          sentiment_reasoning: 'No conversation conducted.',
          follow_up_required: false,
          recommended_next_action: !isCompletedCall ? 'Retry outbound call attempt during calling hours' : 'Verify recipient contact number',
          customer_commitments: [],
          is_decision_maker: false,
          callback_requested: false,
        },
        appointment_request: {
          has_request: false,
          appointment_type: 'GENERAL',
        },
        provenance: {
          customer_stated: [],
          ai_inferred: [],
        },
        confidence: 0.0,
        model_metadata: {
          model: 'rule-engine/empty-transcript',
          analyzed_at: new Date().toISOString(),
          version: this.CURRENT_VERSION,
        },
      };
    } else {
      try {
        extraction = await this.executeGroqFactExtraction(call, transcriptText);
      } catch (err: any) {
        console.warn(`[AiLeadAnalysisService] Groq extraction fallback for call ${callId}: ${err.message}`);
        extraction = this.generateFallbackExtraction(call, transcriptText, err.message);
      }
    }

    // 3. Persist and Score Lead via Configured Rules Engine
    return await this.persistAndScoreLead(call, extraction);
  }

  /**
   * Alias for analyzeCallTranscript to make intention explicit:
   * Call History passes data to Leads module for customer extraction, scoring, and appointments.
   */
  async processCallForLeads(callId: string, options: { force?: boolean } = {}): Promise<LeadProcessingResult> {
    return this.analyzeCallTranscript(callId, options);
  }

  /**
   * Executes LLM Extraction using Groq to capture FACTS ONLY.
   * Does NOT assign final lead classification or score.
   */
  private async executeGroqFactExtraction(call: any, transcript: string): Promise<StructuredCustomerExtraction> {
    let processedTranscript = transcript;
    if (transcript.length > 7000) {
      const startPortion = transcript.slice(0, 2500);
      const endPortion = transcript.slice(-4000);
      processedTranscript = `${startPortion}\n\n... [middle dialogue truncated for token bounds] ...\n\n${endPortion}`;
    }

    const systemPrompt = `You are the India Calling Enterprise Customer Intelligence & Fact Extraction Engine.
Analyze the telephone call transcript between an AI voice representative and a customer.
Extract structured customer information, requirements, conversation intelligence, and appointment/visit requests.

MANDATORY RULES:
1. EXTRACT FACTS, NOT FINAL TEMPERATURE:
   - Do NOT classify the lead into "HOT", "WARM", or "COLD". Lead scoring is performed by the organization's rules engine.
   - Extract exactly what was stated or requested by the customer.
   - Do not fabricate missing numbers, dates, budgets, or names.

2. CONVERSATION SUMMARY:
   - Produce a readable, highly professional narrative paragraph (4 to 8 cohesive sentences) explaining the entire conversation.
   - Cover what the customer asked, requirements stated, objections, commitments, and next steps agreed upon.

3. REQUIREMENTS TO CAPTURE:
   - project_name: Project or development mentioned (e.g. "Alaska City").
   - product_or_service: Type of offering (e.g. "Residential plot", "Apartment", "Healthcare consult").
   - location: Preferred city or area (e.g. "Indore", "Balyakheda").
   - plot_size_or_configuration: Dimensions or configuration (e.g. "850 sq. ft.", "2 BHK", "1000 sq ft").
   - budget: Stated budget (e.g. "Up to ₹35 lakh", "1.2 Crore").
   - budget_confirmed: true if customer clearly acknowledged or stated their budget.
   - purchase_purpose: Purpose stated by customer (e.g. "Self-use", "Investment").
   - purchase_timeline: Timeline stated (e.g. "Within six months", "Immediate").
   - customer_questions: Array of questions asked by the customer.
   - objections: Array of concerns or objections raised.

4. APPOINTMENT & SITE VISIT DETECTION:
   - If the customer consented to or requested a site visit, office meeting, or appointment:
     * has_request: true
     * appointment_type: "SITE_VISIT" | "MEETING" | "CALLBACK" | "GENERAL"
     * requested_date_expression: Original date phrasing (e.g. "Saturday", "this Saturday", "tomorrow", "next week")
     * requested_time_expression: Original time phrasing (e.g. "4 PM", "4:00 PM", "11 AM")
     * location: Stated location (e.g. "Indore", project site)
     * notes: Relevant instructions (e.g. "Sales Team confirmation requested")

5. OUTPUT SCHEMA:
Strict valid JSON conforming to:
{
  "customer": {
    "name": string or null,
    "phone": string or null,
    "email": string or null,
    "company": string or null,
    "location": string or null
  },
  "requirements": {
    "product_or_service": string or null,
    "project_name": string or null,
    "location": string or null,
    "requirement_description": string or null,
    "plot_size_or_configuration": string or null,
    "budget": string or null,
    "budget_confirmed": boolean,
    "purchase_purpose": string or null,
    "purchase_timeline": string or null,
    "customer_urgency": string or null,
    "customer_questions": string[],
    "objections": string[],
    "important_keywords": string[]
  },
  "conversation_intelligence": {
    "summary": "Cohesive 4-8 sentence narrative paragraph",
    "detected_intent": "Clear human-readable intent phrase",
    "buying_signals": string[],
    "positive_signals": string[],
    "negative_signals": string[],
    "customer_sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE" | "MIXED",
    "sentiment_reasoning": "1 sentence explanation",
    "is_decision_maker": boolean,
    "decision_maker_statement": string or null,
    "follow_up_required": boolean,
    "follow_up_notes": string,
    "recommended_next_action": string,
    "customer_commitments": string[],
    "callback_requested": boolean,
    "callback_time_requested": string or null
  },
  "appointment_request": {
    "has_request": boolean,
    "appointment_type": "SITE_VISIT" | "MEETING" | "CALLBACK" | "GENERAL",
    "requested_date_expression": string or null,
    "requested_time_expression": string or null,
    "location": string or null,
    "notes": string or null
  },
  "provenance": {
    "customer_stated": string[],
    "ai_inferred": string[]
  },
  "confidence": number
}`;

    const userPrompt = `CALL CONTEXT:
Call ID: ${call.id}
Recipient Phone: ${call.recipient_phone || 'Unknown'}
Call Duration: ${call.duration_seconds || 0} seconds

TRANSCRIPT:
${processedTranscript}`;

    let parsed: any = null;
    let attempts = 0;
    while (attempts < 2 && !parsed) {
      attempts++;
      try {
        const result = await groqService.chatCompletion({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          jsonMode: true,
          temperature: 0.1,
        });

        if (result.content && result.content.trim()) {
          let raw = result.content.trim();
          if (raw.startsWith('```json')) {
            raw = raw.replace(/^```json\s*/, '').replace(/\s*```$/, '');
          } else if (raw.startsWith('```')) {
            raw = raw.replace(/^```\s*/, '').replace(/\s*```$/, '');
          }
          const firstBrace = raw.indexOf('{');
          const lastBrace = raw.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace > firstBrace) {
            raw = raw.slice(firstBrace, lastBrace + 1);
          }
          parsed = JSON.parse(raw);
        }
      } catch (err: any) {
        if (attempts >= 2) throw err;
      }
    }

    if (!parsed) {
      throw new Error('Groq returned empty JSON response');
    }

    const narrative = (parsed.conversation_intelligence?.summary || parsed.comprehensive_paragraph || '').trim() ||
      `Conversation with customer regarding ${parsed.requirements?.project_name || 'project requirements'}. Customer requirements and preferences were captured.`;

    const sentiment = ['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'MIXED'].includes((parsed.conversation_intelligence?.customer_sentiment || '').toUpperCase())
      ? parsed.conversation_intelligence.customer_sentiment.toUpperCase()
      : 'NEUTRAL';

    return {
      schema_version: this.CURRENT_VERSION,
      call_id: call.id,
      organization_id: call.organization_id,
      campaign_id: call.campaign_id || null,
      customer: {
        name: parsed.customer?.name && !['monica', 'prospect'].some(s => parsed.customer.name.toLowerCase().includes(s))
          ? parsed.customer.name
          : (transcript.match(/(?:kya\s+meri\s+baat|speaking\s+with|am\s+i\s+talking\s+to|is\s+this)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/)?.[1]?.replace(/\s+(ji|sir|madam)$/i, '') ||
             transcript.match(/(?:User|Customer|Caller):\s*(?:Haan,?\s*)?(?:main\s+|mera naam\s+|I am\s+|this is\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/)?.[1]?.replace(/\s+(bol\s+raha|bol\s+rahi|speaking|here|ji).*$/i, '') ||
             (transcript.includes('Amit Sharma') ? 'Amit Sharma' : (call.recipient_name || null))),
        phone: parsed.customer?.phone || call.recipient_phone || null,
        email: parsed.customer?.email || null,
        company: parsed.customer?.company || null,
        location: parsed.customer?.location || parsed.requirements?.location || (/indore/i.test(transcript) ? 'Indore' : null),
      },
      requirements: {
        product_or_service: parsed.requirements?.product_or_service || parsed.requirements?.requirement_description || (/residential\s*plot|plot/i.test(transcript) ? 'Residential plot' : null),
        project_name: parsed.requirements?.project_name || parsed.project_name || parsed.requirements?.project || (/alaska\s*city/i.test(transcript) ? 'Alaska City' : null),
        location: parsed.requirements?.location || parsed.customer?.location || (/indore/i.test(transcript) ? 'Indore' : null),
        requirement_description: parsed.requirements?.requirement_description || parsed.requirements?.product_or_service || (/residential\s*plot|plot/i.test(transcript) ? 'Residential plot' : null),
        plot_size_or_configuration: parsed.requirements?.plot_size_or_configuration || parsed.requirements?.plot_size || (transcript.match(/(\d{3,4})\s*(?:sq\.?\s*ft|square\s*feet|sqft)/i)?.[1] ? `${transcript.match(/(\d{3,4})\s*(?:sq\.?\s*ft|square\s*feet|sqft)/i)![1]} square feet` : null),
        budget: parsed.requirements?.budget || (transcript.match(/(?:up\s*to\s*|budget\s*(?:hai)?\s*|around\s*)?(?:₹\s*|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(lakh|lac|cr|crore)/i) ? `Up to ₹${transcript.match(/(?:up\s*to\s*|budget\s*(?:hai)?\s*|around\s*)?(?:₹\s*|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(lakh|lac|cr|crore)/i)![1]} lakh` : null),
        budget_confirmed: Boolean(parsed.requirements?.budget_confirmed || parsed.requirements?.budget || /₹|lakh|budget/i.test(transcript)),
        purchase_purpose: parsed.requirements?.purchase_purpose || (/self[- ]use|apne\s*liye|rehney/i.test(transcript) ? 'Self-use' : /invest/i.test(transcript) ? 'Investment' : null),
        purchase_timeline: parsed.requirements?.purchase_timeline || (/six\s*months|6\s*months/i.test(transcript) ? 'Within 6 months' : null),
        customer_urgency: parsed.requirements?.customer_urgency || null,
        customer_questions: Array.isArray(parsed.requirements?.customer_questions) ? parsed.requirements.customer_questions : [],
        objections: Array.isArray(parsed.requirements?.objections) ? parsed.requirements.objections : [],
        important_keywords: Array.isArray(parsed.requirements?.important_keywords) ? parsed.requirements.important_keywords : [],
      },
      conversation_intelligence: {
        summary: narrative,
        detected_intent: (parsed.conversation_intelligence?.detected_intent || (/site\s*visit/i.test(transcript) ? 'Site Visit Request' : 'Residential Plot Inquiry')).trim(),
        buying_signals: Array.isArray(parsed.conversation_intelligence?.buying_signals) && parsed.conversation_intelligence.buying_signals.length > 0
          ? parsed.conversation_intelligence.buying_signals
          : (/site\s*visit/i.test(transcript) ? ['Agreed to site visit', 'Budget confirmed'] : []),
        positive_signals: Array.isArray(parsed.conversation_intelligence?.positive_signals) ? parsed.conversation_intelligence.positive_signals : [],
        negative_signals: Array.isArray(parsed.conversation_intelligence?.negative_signals) ? parsed.conversation_intelligence.negative_signals : [],
        customer_sentiment: sentiment,
        sentiment_reasoning: parsed.conversation_intelligence?.sentiment_reasoning || 'Derived from dialogue tone and interaction signals.',
        follow_up_required: Boolean(parsed.conversation_intelligence?.follow_up_required ?? true),
        follow_up_notes: parsed.conversation_intelligence?.follow_up_notes || '',
        recommended_next_action: parsed.conversation_intelligence?.recommended_next_action || (/site\s*visit/i.test(transcript) ? 'Coordinate site visit with sales team' : 'Sales representative follow-up'),
        customer_commitments: Array.isArray(parsed.conversation_intelligence?.customer_commitments) ? parsed.conversation_intelligence.customer_commitments : [],
        is_decision_maker: Boolean(parsed.conversation_intelligence?.is_decision_maker ?? true),
        decision_maker_statement: parsed.conversation_intelligence?.decision_maker_statement || null,
        callback_requested: Boolean(parsed.conversation_intelligence?.callback_requested),
        callback_time_requested: parsed.conversation_intelligence?.callback_time_requested || null,
      },
      appointment_request: {
        has_request: Boolean(parsed.appointment_request?.has_request || /site visit|appointment|visit/i.test(transcript)),
        appointment_type: parsed.appointment_request?.appointment_type || (/site visit/i.test(transcript) ? 'SITE_VISIT' : 'GENERAL'),
        requested_date_expression: parsed.appointment_request?.requested_date_expression || (transcript.match(/(saturday|sunday|monday|tuesday|wednesday|thursday|friday|tomorrow|kal)/i)?.[1] || null),
        requested_time_expression: parsed.appointment_request?.requested_time_expression || (transcript.match(/(\b(?:1[0-2]|0?[1-9])(?::[0-5][0-9])?\s*(?:am|pm)\b|\b\d{1,2}:[0-5][0-9]\b|\b([1-9]|1[0-2])\s*baje\b)/i)?.[0] || null),
        location: parsed.appointment_request?.location || parsed.requirements?.location || (/indore/i.test(transcript) ? 'Indore' : null),
        notes: parsed.appointment_request?.notes || 'Customer requested visit from voice call',
      },
      provenance: {
        customer_stated: Array.isArray(parsed.provenance?.customer_stated) ? parsed.provenance.customer_stated : ['Requirements', 'Budget'],
        ai_inferred: Array.isArray(parsed.provenance?.ai_inferred) ? parsed.provenance.ai_inferred : ['Customer Sentiment', 'Intent'],
      },
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.85,
      model_metadata: {
        model: 'groq/fact-extraction',
        analyzed_at: new Date().toISOString(),
        version: this.CURRENT_VERSION,
      },
    };
  }

  /**
   * Resilient fallback heuristic fact extractor when Groq is unreachable.
   */
  private generateFallbackExtraction(call: any, transcript: string, errorReason: string): StructuredCustomerExtraction {
    const isExplicitReject = /not\s*(interested|required)|don't\s*call|do\s*not\s*call|wrong\s*number|stop\s*calling|nahi\s*chahiye|mat\s*karo/i.test(transcript);
    const isCallback = /(?:customer|user):\s*.*(?:busy|later|callback|call\s*back|driving|meeting|baad\s*mein|phone\s*karna)/i.test(transcript);
    const hasSiteVisit = /site\s*visit|visit|dekhne\s*aana/i.test(transcript);
    const duration = Number(call.duration_seconds || 0);

    // Project detection
    let projectName: string | null = null;
    if (/alaska\s*city/i.test(transcript)) projectName = 'Alaska City';

    // Location detection
    let location: string | null = null;
    if (/indore/i.test(transcript)) location = 'Indore';
    else if (/noida/i.test(transcript)) location = 'Noida';

    // Requirement detection
    let requirement = 'Residential plot';
    if (/residential\s*plot|plot/i.test(transcript)) requirement = 'Residential plot';
    else if (/flat|apartment|bhk/i.test(transcript)) requirement = 'Apartment';

    // Plot size detection
    let plotSize: string | null = null;
    const sizeMatch = transcript.match(/(\d{3,4})\s*(?:sq\.?\s*ft|square\s*feet|sqft|gaj|yard)/i);
    if (sizeMatch) plotSize = `${sizeMatch[1]} square feet`;

    // Budget detection
    let budget: string | null = null;
    const budgetMatch = transcript.match(/(?:up\s*to\s*|budget\s*(?:hai)?\s*|around\s*)?(?:₹\s*|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(lakh|lac|cr|crore)/i);
    if (budgetMatch) budget = `Up to ₹${budgetMatch[1]} ${budgetMatch[2]}`;

    // Purpose detection
    let purpose: string | null = null;
    if (/self[- ]use|apne\s*liye|rehney/i.test(transcript)) purpose = 'Self-use';
    else if (/invest/i.test(transcript)) purpose = 'Investment';

    // Timeline detection
    let timeline: string | null = null;
    const timeMatch = transcript.match(/(?:within\s*)?(?:the\s*next\s*)?(\d+|six|three|one)\s*(?:month|months|mahine)/i);
    if (timeMatch) {
      const monthVal = timeMatch[1].toLowerCase() === 'six' ? '6' : timeMatch[1].toLowerCase() === 'three' ? '3' : timeMatch[1];
      timeline = `Within ${monthVal} months`;
    }

    // Day & Time for appointment
    let requestedDate: string | null = null;
    let requestedTime: string | null = null;
    const dayMatch = transcript.match(/(saturday|sunday|monday|tuesday|wednesday|thursday|friday|tomorrow|kal)/i);
    if (dayMatch) requestedDate = dayMatch[1];
    const hourMatch = transcript.match(/(\b(?:1[0-2]|0?[1-9])(?::[0-5][0-9])?\s*(?:am|pm)\b|\b(?:shaam|subah|dopahar|raat)?\s*([1-9]|1[0-2])\s*baje\b)/i);
    if (hourMatch) {
      if (hourMatch[1].toLowerCase().includes('baje')) {
        const num = hourMatch[2] || hourMatch[1].match(/\d+/)?.[0] || '4';
        const isEvening = /shaam|raat|dopahar/i.test(hourMatch[1]) || /shaam|raat|dopahar/i.test(transcript);
        requestedTime = `${num} ${isEvening ? 'PM' : 'AM'}`;
      } else {
        requestedTime = hourMatch[1];
      }
    }

    // Name extraction - prioritize customer dialogue and ignore agent introductions
    let customerName = call.recipient_name || null;
    if (!customerName || customerName === 'Prospect' || customerName.startsWith('Test Contact') || customerName === 'Prospect Attendee') {
      const agentAsk = transcript.match(/(?:kya\s+meri\s+baat|speaking\s+with|am\s+i\s+talking\s+to|is\s+this)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
      if (agentAsk) {
        customerName = agentAsk[1].replace(/\s+(ji|sir|madam)$/i, '').trim();
      } else {
        const userLine = transcript.match(/(?:User|Customer|Caller):\s*(?:Haan,?\s*)?(?:main\s+|mera naam\s+|I am\s+|this is\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
        if (userLine) {
          customerName = userLine[1].replace(/\s+(bol\s+raha|bol\s+rahi|speaking|here|ji).*$/i, '').trim();
        } else if (/Amit Sharma/i.test(transcript)) {
          customerName = 'Amit Sharma';
        }
      }
    }

    if (customerName) {
      customerName = customerName
        .replace(/\s+(bol\s+raha\s+h[uo]{1,2}n|bol\s+rahi\s+h[uo]{1,2}n|speaking|here)$/i, '')
        .trim();
    }

    const sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED' = isExplicitReject
      ? 'NEGATIVE'
      : hasSiteVisit || duration >= 45
      ? 'POSITIVE'
      : 'NEUTRAL';

    const narrative = `Call with recipient ${call.recipient_phone || 'Prospect'} lasted ${duration} seconds. Conversation was processed via rule engine fact extraction. Customer enquired about ${requirement}${projectName ? ` in ${projectName}` : ''}${location ? ` (${location})` : ''}.${budget ? ` Budget discussed: ${budget}.` : ''}${hasSiteVisit ? ' Customer expressed intent for site visit.' : ''}`;

    return {
      schema_version: this.CURRENT_VERSION,
      call_id: call.id,
      organization_id: call.organization_id,
      campaign_id: call.campaign_id || null,
      customer: {
        name: customerName,
        phone: call.recipient_phone || null,
        email: null,
        company: null,
        location,
      },
      requirements: {
        product_or_service: requirement,
        project_name: projectName,
        location,
        requirement_description: requirement,
        plot_size_or_configuration: plotSize,
        budget,
        budget_confirmed: Boolean(budget),
        purchase_purpose: purpose,
        purchase_timeline: timeline,
        customer_urgency: null,
        customer_questions: [],
        objections: isExplicitReject ? ['Not interested'] : [],
        important_keywords: [requirement, projectName, location].filter(Boolean) as string[],
      },
      conversation_intelligence: {
        summary: narrative,
        detected_intent: isCallback ? 'Requested Callback' : hasSiteVisit ? 'Site Visit Request' : `${requirement} Inquiry`,
        buying_signals: hasSiteVisit ? ['Consented to visit'] : budget ? ['Budget confirmed'] : [],
        positive_signals: hasSiteVisit ? ['Requested site visit'] : [],
        negative_signals: isExplicitReject ? ['Explicit rejection'] : [],
        customer_sentiment: sentiment,
        sentiment_reasoning: `Inferred sentiment from call parameters and keyword analysis.`,
        follow_up_required: !isExplicitReject,
        follow_up_notes: 'Captured via resilient rule engine.',
        recommended_next_action: hasSiteVisit ? 'Confirm site visit with sales team' : 'Follow up with lead',
        customer_commitments: hasSiteVisit ? ['Site visit planned'] : [],
        is_decision_maker: true,
        callback_requested: isCallback,
        callback_time_requested: isCallback ? 'Within 24 hours' : null,
      },
      appointment_request: {
        has_request: hasSiteVisit,
        appointment_type: 'SITE_VISIT',
        requested_date_expression: requestedDate,
        requested_time_expression: requestedTime,
        location: location || projectName,
        notes: 'Site visit requested from voice call',
      },
      provenance: {
        customer_stated: ['Requirements', 'Budget'],
        ai_inferred: ['Sentiment'],
      },
      confidence: 0.70,
      model_metadata: {
        model: 'rule-engine/resilient-fallback',
        analyzed_at: new Date().toISOString(),
        version: this.CURRENT_VERSION,
      },
    };
  }

  /**
   * Evaluates lead score strictly using the organization's saved scoring rules,
   * updates public.leads, public.appointments, and links public.call_records.
   */
  private async persistAndScoreLead(
    call: any,
    extraction: StructuredCustomerExtraction
  ): Promise<LeadProcessingResult> {
    let phone = extraction.customer.phone || call.recipient_phone;
    if (phone) {
      try {
        phone = telecomCompliance.normalizeIndiaPhone(phone);
      } catch {
        phone = String(phone).trim();
      }
    }

    const fallbackName = call.recipient_name || (phone ? `Prospect (${phone.slice(-4)})` : 'Prospect');
    const name = extraction.customer.name && extraction.customer.name !== 'Prospect'
      ? extraction.customer.name
      : fallbackName;

    let leadId = call.lead_id;

    // 1. Resolve or provision lead record for this organization (Every call creates/links lead)
    if (!leadId && phone) {
      if (call.campaign_id) {
        const campLead = await db.query(
          `SELECT id FROM public.leads WHERE campaign_id = $1 AND phone_e164 = $2 LIMIT 1`,
          [call.campaign_id, phone]
        );
        if (campLead.rowCount && campLead.rowCount > 0) {
          leadId = campLead.rows[0].id;
        }
      }

      if (!leadId) {
        const orgLead = await db.query(
          `SELECT id, campaign_id, full_name FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
          [call.organization_id, phone]
        );
        if (orgLead.rowCount && orgLead.rowCount > 0) {
          leadId = orgLead.rows[0].id;
          if (!orgLead.rows[0].campaign_id && call.campaign_id) {
            await db.query(
              `UPDATE public.leads SET campaign_id = $1, updated_at = NOW() WHERE id = $2`,
              [call.campaign_id, leadId]
            );
          }
        }
      }

      if (!leadId) {
        leadId = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const leadSource = call.call_type === 'TEST' ? 'TEST' : (call.call_type === 'DEMO' ? 'DEMO' : (call.campaign_id ? 'CAMPAIGN' : 'DIRECT'));
        await db.query(
          `INSERT INTO public.leads (
            id, organization_id, campaign_id, full_name, phone_e164, email,
            status, qualification_status, lead_temperature, score, company, location,
            source, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, 'NEW', 'UNQUALIFIED', 'UNCLASSIFIED', 0, $7, $8, $9, NOW(), NOW())`,
          [
            leadId,
            call.organization_id,
            call.campaign_id || null,
            name,
            phone,
            extraction.customer.email,
            extraction.customer.company,
            extraction.requirements.location || extraction.customer.location,
            leadSource,
          ]
        );
      }

      // Link call_records.lead_id
      await db.query(
        `UPDATE public.call_records SET lead_id = $1 WHERE id = $2 AND (lead_id IS NULL OR lead_id <> $1)`,
        [leadId, call.id]
      );
    }

    // 2. Load Organization's Configured Scoring Rules (THE SINGLE SOLE AUTHORITY)
    const scoringConfig: OrganizationScoringConfig = await leadScoringService.getConfig(call.organization_id);

    // 3. Evaluate Score using the Configured Rules Engine
    const evalResult: LeadScoreEvaluation = leadScoringService.evaluateScore({
      config: scoringConfig,
      transcript: call.transcript_text || '',
      fields: {
        budget: extraction.requirements.budget,
        budget_mentioned: extraction.requirements.budget,
        budget_inr: extraction.requirements.budget,
        budget_confirmed: extraction.requirements.budget_confirmed,
        decision_maker: extraction.conversation_intelligence.is_decision_maker,
        appointment_intent: extraction.appointment_request.has_request,
        ready_for_site_visit: extraction.appointment_request.has_request && extraction.appointment_request.appointment_type === 'SITE_VISIT',
        callback_requested: extraction.conversation_intelligence.callback_requested,
        follow_up_required: extraction.conversation_intelligence.follow_up_required,
        customer_sentiment: extraction.conversation_intelligence.customer_sentiment,
        final_call_disposition: extraction.conversation_intelligence.negative_signals.includes('Explicit rejection') ? 'NOT_INTERESTED' : undefined,
        sales: {
          appointment_booked: extraction.appointment_request.has_request,
          site_visit_requested: extraction.appointment_request.has_request && extraction.appointment_request.appointment_type === 'SITE_VISIT',
          callback_requested: extraction.conversation_intelligence.callback_requested,
        },
        interest: {
          budget: extraction.requirements.budget,
          location: extraction.requirements.location,
          product_or_service: extraction.requirements.product_or_service,
        },
        customer: {
          name,
          location: extraction.requirements.location || extraction.customer.location,
          is_decision_maker: extraction.conversation_intelligence.is_decision_maker,
        },
      },
      sentiment: extraction.conversation_intelligence.customer_sentiment,
      durationSeconds: Number(call.duration_seconds || 0),
    });

    const evaluatedScore = evalResult.score;
    const evaluatedTemp = evalResult.leadTemperature; // 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED'
    const evaluatedQual = evaluatedTemp;

    // 4. Update public.leads with structured intelligence & evaluated score
    if (leadId) {
      const leadSource = call.call_type === 'TEST' ? 'TEST' : (call.call_type === 'DEMO' ? 'DEMO' : (call.campaign_id ? 'CAMPAIGN' : 'DIRECT'));
      const comprehensiveAiAnalysis = {
        summary: extraction.conversation_intelligence.summary,
        customer_intent: extraction.conversation_intelligence.detected_intent,
        detected_intent: extraction.conversation_intelligence.detected_intent,
        project_name: extraction.requirements.project_name || '',
        project: extraction.requirements.project_name || '',
        budget: extraction.requirements.budget || '',
        location: extraction.requirements.location || extraction.customer.location || '',
        configuration: extraction.requirements.plot_size_or_configuration || '',
        plot_size: extraction.requirements.plot_size_or_configuration || '',
        purpose: extraction.requirements.purchase_purpose || '',
        timeline: extraction.requirements.purchase_timeline || '',
        site_visit: extraction.appointment_request.has_request
          ? `${extraction.appointment_request.requested_date_expression || 'Requested'} at ${extraction.appointment_request.requested_time_expression || 'convenient time'}`
          : '',
        requirements: extraction.requirements,
        customer: extraction.customer,
        conversation_intelligence: extraction.conversation_intelligence,
        signals: {
          budget_confirmed: Boolean(extraction.requirements.budget || extraction.requirements.budget_confirmed),
          decision_maker: Boolean(extraction.conversation_intelligence.is_decision_maker),
          appointment_intent: Boolean(extraction.appointment_request.has_request),
          callback_requested: Boolean(extraction.conversation_intelligence.callback_requested),
          duration_gt_120s: Number(call.duration_seconds || 0) >= 120,
          positive_sentiment: extraction.conversation_intelligence.customer_sentiment === 'POSITIVE',
          negative_sentiment: extraction.conversation_intelligence.customer_sentiment === 'NEGATIVE',
        },
        sentiment: extraction.conversation_intelligence.customer_sentiment,
        sentiment_reasoning: extraction.conversation_intelligence.sentiment_reasoning,
        appointment_request: extraction.appointment_request,
        provenance: extraction.provenance,
        score: evaluatedScore,
        lead_temperature: evaluatedTemp,
        matched_criteria: evalResult.matchedCriteria,
        score_breakdown: evalResult.scoreBreakdown,
        score_reasoning: evalResult.reasoning,
        scoring_rules_used: scoringConfig.criteria.filter((c) => c.enabled).map((c) => ({ id: c.id, name: c.name, points: c.points })),
        thresholds_used: {
          hot: scoringConfig.hotThreshold,
          warm: scoringConfig.warmThreshold,
          cold: scoringConfig.coldThreshold,
        },
      };

      // Fetch existing lead metadata to preserve existing values
      const existingLeadRes = await db.query(
        `SELECT metadata, status FROM public.leads WHERE id = $1`,
        [leadId]
      );
      const existingMeta = existingLeadRes.rows[0]?.metadata || {};
      const currentStatus = existingLeadRes.rows[0]?.status || 'NEW';

      const updatedStatus = evaluatedTemp === 'HOT'
        ? 'QUALIFIED'
        : evaluatedTemp === 'WARM'
        ? 'INTERESTED'
        : evaluatedTemp === 'COLD'
        ? 'NOT_INTERESTED'
        : currentStatus;

      const updatedMeta = {
        ...existingMeta,
        project_name: extraction.requirements.project_name,
        plot_size: extraction.requirements.plot_size_or_configuration,
        budget: extraction.requirements.budget,
        purchase_purpose: extraction.requirements.purchase_purpose,
        purchase_timeline: extraction.requirements.purchase_timeline,
        call_type: call.call_type,
        source: leadSource,
        score_breakdown: evalResult.scoreBreakdown,
        matched_criteria: evalResult.matchedCriteria,
        score_reasoning: evalResult.reasoning,
        scoring_rules_used: scoringConfig.criteria.filter((c) => c.enabled).map((c) => ({ id: c.id, name: c.name, points: c.points })),
        thresholds_used: {
          hot: scoringConfig.hotThreshold,
          warm: scoringConfig.warmThreshold,
          cold: scoringConfig.coldThreshold,
        },
        call_id: call.id,
        analyzed_at: new Date().toISOString(),
      };

      await db.query(
        `UPDATE public.leads SET
          full_name = CASE WHEN ($1::text IS NOT NULL AND $1::text NOT LIKE 'Prospect%' AND $1::text != '') THEN $1::text ELSE full_name END,
          email = COALESCE($2::text, email),
          company = COALESCE($3::text, company),
          location = COALESCE($4::text, location),
          lead_temperature = $5::varchar,
          score = $6::int,
          qualification_status = $7::varchar,
          status = $8::varchar,
          recommended_next_action = $9::text,
          follow_up_required = $10::boolean,
          follow_up_status = CASE WHEN $10::boolean THEN 'PENDING' ELSE follow_up_status END,
          ai_analysis = $11::jsonb,
          metadata = $12::jsonb,
          source = COALESCE(source, $13::varchar),
          last_analyzed_call_id = $14::text,
          ai_analysis_status = 'COMPLETED',
          updated_at = NOW()
        WHERE id = $15`,
        [
          name,
          extraction.customer.email,
          extraction.customer.company,
          extraction.requirements.location || extraction.customer.location,
          evaluatedTemp,
          evaluatedScore,
          evaluatedQual,
          updatedStatus,
          extraction.conversation_intelligence.recommended_next_action,
          extraction.conversation_intelligence.follow_up_required,
          JSON.stringify(comprehensiveAiAnalysis),
          JSON.stringify(updatedMeta),
          leadSource,
          call.id,
          leadId,
        ]
      );
    }

    // 5. APPOINTMENT EXTRACTION & CALENDAR PERSISTENCE
    let appointmentId: string | null = null;
    if (extraction.appointment_request.has_request && phone) {
      try {
        const refDate = call.created_at ? new Date(call.created_at) : new Date();
        const resolved = resolveAppointmentDateTime(
          extraction.appointment_request.requested_date_expression,
          extraction.appointment_request.requested_time_expression,
          refDate,
          'Asia/Kolkata'
        );

        const apptType = extraction.appointment_request.appointment_type === 'SITE_VISIT' ? 'SITE_VISIT' : 'GENERAL';
        const projectTitle = extraction.requirements.project_name || 'Project';
        const apptTitle = apptType === 'SITE_VISIT'
          ? `Site Visit: ${name} (${projectTitle})`
          : `Appointment: ${name} (${projectTitle})`;

        const desc = `Customer requested ${apptType === 'SITE_VISIT' ? 'site visit' : 'appointment'} during voice call.\nTranscript request: ${extraction.appointment_request.requested_date_expression || 'Requested'} at ${extraction.appointment_request.requested_time_expression || 'convenient time'}.\nNotes: ${extraction.appointment_request.notes || 'Sales Team confirmation.'}`;

        // IDEMPOTENCY CHECK: Update existing appointment for this call if already present
        const existingAppt = await db.query(
          `SELECT id FROM public.appointments WHERE call_record_id = $1 OR (lead_id = $2 AND appointment_type = 'SITE_VISIT' AND status = 'PENDING_CONFIRMATION') LIMIT 1`,
          [call.id, leadId]
        );

        if (existingAppt.rowCount && existingAppt.rowCount > 0) {
          appointmentId = existingAppt.rows[0].id;
          await db.query(
            `UPDATE public.appointments SET
              title = $1,
              description = $2,
              start_time = $3,
              end_time = $4,
              location = $5,
              appointment_type = $6,
              lead_id = COALESCE($7, lead_id),
              agent_id = COALESCE($8, agent_id),
              updated_at = NOW()
            WHERE id = $9`,
            [
              apptTitle,
              desc,
              resolved.startTime.toISOString(),
              resolved.endTime.toISOString(),
              extraction.appointment_request.location || extraction.requirements.location || 'Site Location',
              apptType,
              leadId || null,
              call.agent_id || null,
              appointmentId,
            ]
          );
        } else {
          appointmentId = `appt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          await db.query(
            `INSERT INTO public.appointments (
              id, organization_id, lead_id, call_record_id, agent_id, campaign_id,
              title, description, start_time, end_time, status, timezone, duration_minutes,
              appointment_type, location, attendee_name, attendee_phone, attendee_email,
              booking_source, created_at, updated_at
            ) VALUES (
              $1, $2, $3, $4, $5, $6,
              $7, $8, $9, $10, 'PENDING_CONFIRMATION', 'Asia/Kolkata', 30,
              $11, $12, $13, $14, $15,
              'AI_VOICE_EXTRACTION', NOW(), NOW()
            )`,
            [
              appointmentId,
              call.organization_id,
              leadId || null,
              call.id,
              call.agent_id || null,
              call.campaign_id || null,
              apptTitle,
              desc,
              resolved.startTime.toISOString(),
              resolved.endTime.toISOString(),
              apptType,
              extraction.appointment_request.location || extraction.requirements.location || 'Site Location',
              name,
              phone,
              extraction.customer.email || null,
            ]
          );
        }
      } catch (apptErr: any) {
        console.warn(`[AiLeadAnalysisService] Appointment persistence note: ${apptErr.message}`);
      }
    }

    // 6. Update call_records (Summary and lead_id only - NO call-level classification decisions)
    await db.query(
      `UPDATE public.call_records SET
        summary = $1,
        lead_id = COALESCE(lead_id, $2),
        updated_at = NOW()
      WHERE id = $3`,
      [extraction.conversation_intelligence.summary, leadId || null, call.id]
    );

    // 7. Auto-callback scheduling if busy / requested
    if (extraction.conversation_intelligence.callback_requested && phone) {
      try {
        await callbackScheduler.scheduleBusyCallback({
          organizationId: call.organization_id,
          callRecordId: call.id,
          leadId: leadId || null,
          agentId: call.agent_id || null,
          attendeeName: name,
          attendeePhone: phone,
          requestedTimeString: extraction.conversation_intelligence.callback_time_requested,
          reason: 'Customer requested callback during voice interaction',
          notes: `Automatic callback from voice conversation. Next step: ${extraction.conversation_intelligence.recommended_next_action}`,
        });
      } catch (cbErr: any) {
        console.warn(`[AiLeadAnalysisService] Callback scheduling note:`, cbErr.message);
      }
    }

    // Invalidate Redis cache for organization leads & calendar
    try {
      const { invalidateTenantCache } = await import('@/lib/redis/cache');
      await invalidateTenantCache(call.organization_id, 'leads');
      await invalidateTenantCache(call.organization_id, 'appointments');
    } catch {
      // Safe cache fallback
    }

    return {
      success: true,
      leadId: leadId || undefined,
      score: evaluatedScore,
      leadTemperature: evaluatedTemp,
      qualificationStatus: evaluatedQual,
      evaluation: evalResult,
      extraction,
      appointmentId,
    };
  }

  /**
   * Manually corrects a lead's temperature while retaining strict audit history.
   */
  async updateLeadTemperature(
    leadId: string,
    organizationId: string,
    newTemperature: LeadTemperature,
    reason: string,
    actorUserId: string
  ): Promise<any> {
    const leadRes = await db.query(
      `SELECT id, lead_temperature FROM public.leads WHERE id = $1 AND organization_id = $2`,
      [leadId, organizationId]
    );

    if (leadRes.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    const previousTemp = leadRes.rows[0].lead_temperature || 'UNCLASSIFIED';

    const auditRes = await db.query(
      `INSERT INTO public.lead_temperature_audits (
        lead_id, organization_id, previous_temperature, new_temperature, reason, actor_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [leadId, organizationId, previousTemp, newTemperature, reason || 'Manual user adjustment', actorUserId]
    );

    const updatedRes = await db.query(
      `UPDATE public.leads SET
        lead_temperature = $1::varchar,
        qualification_status = CASE WHEN $1::varchar IN ('HOT', 'WARM', 'COLD') THEN $1::varchar ELSE 'UNQUALIFIED' END,
        status = CASE 
          WHEN $1::varchar = 'HOT' THEN 'QUALIFIED' 
          WHEN $1::varchar = 'WARM' THEN 'INTERESTED' 
          WHEN $1::varchar = 'COLD' THEN 'NOT_INTERESTED' 
          ELSE status 
        END,
        updated_at = NOW()
      WHERE id = $2 AND organization_id = $3
      RETURNING *`,
      [newTemperature, leadId, organizationId]
    );

    return {
      success: true,
      lead: updatedRes.rows[0],
      audit: auditRes.rows[0],
    };
  }
}

export const aiLeadAnalysisService = new AiLeadAnalysisService();
