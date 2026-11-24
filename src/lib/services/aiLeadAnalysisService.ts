import { db } from '@/lib/db/db';
import { groqService } from './groqService';
import { callbackScheduler } from './callbackScheduler';
import { telecomCompliance } from '../compliance/telecomCompliance';

export type LeadTemperature = 'HOT' | 'WARM' | 'COLD' | 'INSUFFICIENT INFORMATION' | 'UNCLASSIFIED';

export interface StructuredAiLeadAnalysis {
  schema_version: string;
  call_id: string;
  organization_id: string;
  campaign_id: string | null;
  lead_qualified: boolean;
  lead_temperature: LeadTemperature;
  confidence: number;
  comprehensive_paragraph: string;
  classification: 'HOT' | 'WARM' | 'COLD' | 'INSUFFICIENT INFORMATION';
  classification_reasoning: string;
  customer_sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED';
  sentiment_reasoning: string;
  detected_intent: string;
  customer: {
    name: string | null;
    phone: string | null;
    email: string | null;
    company: string | null;
    location: string | null;
  };
  interest: {
    primary_intent: string | null;
    specific_use_case: string | null;
    budget_mentioned: string | null;
    timeline: string | null;
    product_or_service?: string | null;
    requirements?: string[];
    budget?: string | null;
    location?: string | null;
  };
  conversation_analysis: {
    summary: string;
    key_objections: string[];
    buying_signals: string[];
    customer_sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED';
    sentiment_reasoning?: string;
    objections?: string[];
    questions?: string[];
  };
  sales: {
    recommended_next_action: string;
    follow_up_required: boolean;
    follow_up_notes: string;
    callback_requested?: boolean;
    callback_time_requested?: string | null;
    callback_reason?: string | null;
  };
  analysis_status: 'COMPLETED' | 'FAILED' | 'REVIEW_REQUIRED';
  model_metadata?: {
    model: string;
    analyzed_at: string;
    version: string;
  };
}

export class AiLeadAnalysisService {
  private readonly CURRENT_VERSION = '2.0';

  /**
   * Main entry point: Analyzes a saved call transcript using Groq LLM
   * and persists structured lead intelligence, full natural language analysis, and auto-callbacks.
   */
  async analyzeCallTranscript(
    callId: string,
    options: { force?: boolean } = {}
  ): Promise<{ success: boolean; analysis?: StructuredAiLeadAnalysis; error?: string }> {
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

    // Idempotency check: don't re-analyze if already completed for this version unless forced
    if (!options.force) {
      const existingAnalysis = await db.query(
        `SELECT structured_output, status FROM public.transcript_lead_analyses 
         WHERE call_id = $1 AND analysis_version = $2 AND status = 'COMPLETED'`,
        [callId, this.CURRENT_VERSION]
      );

      if (existingAnalysis.rowCount && existingAnalysis.rowCount > 0) {
        return {
          success: true,
          analysis: existingAnalysis.rows[0].structured_output as StructuredAiLeadAnalysis,
        };
      }
    }

    const transcriptText = (call.transcript_text || '').trim();
    const hasSufficientTranscript = transcriptText.length >= 25;
    const isCompletedCall = call.status === 'COMPLETED' || call.status === 'CONNECTED';

    // 2. If call failed, unanswered, or transcript is empty/insufficient, mark as INSUFFICIENT INFORMATION without hallucination
    if (!hasSufficientTranscript || !isCompletedCall) {
      const reasonSummary = !isCompletedCall
        ? `Call did not connect (Status: ${call.status}). No spoken sales conversation occurred.`
        : 'The call transcript is empty or insufficient to evaluate customer intent or qualification.';

      const emptyAnalysis: StructuredAiLeadAnalysis = {
        schema_version: this.CURRENT_VERSION,
        call_id: call.id,
        organization_id: call.organization_id,
        campaign_id: call.campaign_id || null,
        lead_qualified: false,
        lead_temperature: 'INSUFFICIENT INFORMATION',
        confidence: 0.0,
        comprehensive_paragraph: reasonSummary,
        classification: 'INSUFFICIENT INFORMATION',
        classification_reasoning: !isCompletedCall
          ? `Call status was ${call.status}; audio connection was not established.`
          : 'Under 25 characters of dialogue recorded; no meaningful verbal interaction took place.',
        customer_sentiment: 'NEUTRAL',
        sentiment_reasoning: 'Neutral: No bilateral conversation was conducted.',
        detected_intent: !isCompletedCall ? `Call Attempt (${call.status})` : 'Unanswered / Dropped Call',
        customer: {
          name: call.recipient_name || null,
          phone: call.recipient_phone || null,
          email: null,
          company: null,
          location: null,
        },
        interest: {
          primary_intent: null,
          specific_use_case: null,
          budget_mentioned: null,
          timeline: null,
          product_or_service: null,
          requirements: [],
          budget: null,
          location: null,
        },
        conversation_analysis: {
          summary: reasonSummary,
          key_objections: [],
          buying_signals: [],
          customer_sentiment: 'NEUTRAL',
          sentiment_reasoning: 'No conversation took place.',
          objections: [],
          questions: [],
        },
        sales: {
          recommended_next_action: !isCompletedCall ? 'Retry outbound call attempt during calling hours' : 'Verify recipient contact number',
          follow_up_required: false,
          follow_up_notes: 'Unclassified: insufficient verbal dialogue to qualify.',
        },
        analysis_status: 'COMPLETED',
        model_metadata: {
          model: 'rule-engine/empty-transcript',
          analyzed_at: new Date().toISOString(),
          version: this.CURRENT_VERSION,
        },
      };

      await this.persistAnalysis(call, emptyAnalysis);
      return { success: true, analysis: emptyAnalysis };
    }

    // 3. Format prompt and call Groq LLM
    try {
      const analysis = await this.executeGroqAnalysis(call, transcriptText);
      await this.persistAnalysis(call, analysis);
      return { success: true, analysis };
    } catch (err: any) {
      console.warn(`[AiLeadAnalysisService] Groq analysis unavailable for call ${callId} (${err.message}). Applying resilient fallback analysis so leads are preserved.`);

      const fallbackAnalysis = this.generateFallbackAnalysis(call, transcriptText, err.message);
      try {
        await this.persistAnalysis(call, fallbackAnalysis);
        return { success: true, analysis: fallbackAnalysis };
      } catch (persistErr: any) {
        console.error(`[AiLeadAnalysisService] Error persisting fallback analysis for call ${callId}:`, persistErr.message);

        await db.query(`
          INSERT INTO public.transcript_lead_analyses (
            call_id, organization_id, campaign_id, lead_id, analysis_version,
            lead_temperature, status, error_message, updated_at
          ) VALUES ($1, $2, $3, $4, $5, 'UNCLASSIFIED', 'FAILED', $6, NOW())
          ON CONFLICT (call_id, analysis_version) DO UPDATE SET
            status = 'FAILED',
            error_message = EXCLUDED.error_message,
            updated_at = NOW()
        `, [call.id, call.organization_id, call.campaign_id, call.lead_id, this.CURRENT_VERSION, persistErr.message || err.message]);

        return { success: false, error: err.message };
      }
    }
  }

  /**
   * Resilient fallback intelligence generator:
   * When LLM provider hits rate limits (TPM 8000) or fails,
   * extracts key signals heuristically to ensure every call creates/links
   * a lead in PostgreSQL without dropping contacts.
   */
  private generateFallbackAnalysis(call: any, transcript: string, errorReason: string): StructuredAiLeadAnalysis {
    const isExplicitReject = /not\s*(interested|required)|don't\s*call|do\s*not\s*call|wrong\s*number|stop\s*calling|nahi\s*chahiye|mat\s*karo/i.test(transcript);
    const isCallback = /busy|later|callback|call\s*back|driving|meeting|baad\s*mein|phone\s*karna/i.test(transcript);
    const isPositive = /interested|pricing|price|cost|budget|buy|quote|demo|meeting|kharidna|details|brochure|plot|site\s*visit/i.test(transcript);
    const duration = Number(call.duration_seconds || 0);

    let classification: 'HOT' | 'WARM' | 'COLD' | 'INSUFFICIENT INFORMATION' = 'INSUFFICIENT INFORMATION';
    if (isExplicitReject) {
      classification = 'COLD';
    } else if (isPositive && duration >= 60) {
      classification = 'HOT';
    } else if (isPositive || isCallback || duration >= 45) {
      classification = 'WARM';
    } else if (duration < 15) {
      classification = 'INSUFFICIENT INFORMATION';
    } else {
      classification = 'WARM';
    }

    const sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED' =
      classification === 'HOT' ? 'POSITIVE' :
      classification === 'COLD' ? 'NEGATIVE' :
      isPositive ? 'POSITIVE' : 'NEUTRAL';

    const narrative = `Call with recipient ${call.recipient_phone || 'Prospect'} lasted ${duration} seconds. Conversation was processed via rule engine fallback (${errorReason.substring(0, 80)}). Customer exhibited ${sentiment.toLowerCase()} engagement signals.`;

    const classificationReasoning =
      classification === 'HOT' ? 'High duration dialogue with positive purchase and pricing keywords detected.' :
      classification === 'WARM' ? 'Customer engaged in dialogue with questions or callback indicator.' :
      classification === 'COLD' ? 'Customer explicitly declined or expressed lack of interest.' :
      'Brief audio connection without conclusive buying signals.';

    const detectedIntent = isCallback ? 'Requested Callback' : isPositive ? 'Product / Pricing Inquiry' : 'General Call';

    return {
      schema_version: this.CURRENT_VERSION,
      call_id: call.id,
      organization_id: call.organization_id,
      campaign_id: call.campaign_id || null,
      lead_qualified: Boolean(classification === 'HOT' || classification === 'WARM'),
      lead_temperature: classification,
      confidence: 0.65,
      comprehensive_paragraph: narrative,
      classification,
      classification_reasoning: classificationReasoning,
      customer_sentiment: sentiment,
      sentiment_reasoning: `Inferred sentiment based on dialogue duration (${duration}s) and keyword matching.`,
      detected_intent: detectedIntent,
      customer: {
        name: call.recipient_name || 'Prospect',
        phone: call.recipient_phone || null,
        email: null,
        company: null,
        location: null,
      },
      interest: {
        primary_intent: detectedIntent,
        specific_use_case: null,
        budget_mentioned: null,
        timeline: null,
        product_or_service: detectedIntent,
        requirements: [],
        budget: null,
        location: null,
      },
      conversation_analysis: {
        summary: narrative,
        key_objections: isExplicitReject ? ['Not interested'] : [],
        buying_signals: isPositive ? ['Positive enquiry keywords'] : [],
        customer_sentiment: sentiment,
        sentiment_reasoning: `Rule-engine inferred sentiment based on call parameters.`,
        objections: isExplicitReject ? ['Declined offer'] : [],
        questions: [],
      },
      sales: {
        recommended_next_action: classification === 'HOT'
          ? 'Immediate priority follow-up call'
          : isCallback
          ? 'Scheduled callback at convenient time'
          : 'Standard lead nurture cycle',
        follow_up_required: Boolean(classification === 'HOT' || classification === 'WARM'),
        follow_up_notes: `Processed via resilient fallback. Lead safely preserved in CRM.`,
        callback_requested: isCallback,
        callback_time_requested: isCallback ? 'Within 24 hours' : null,
      },
      analysis_status: 'COMPLETED',
      model_metadata: {
        model: 'rule-engine/resilient-fallback',
        analyzed_at: new Date().toISOString(),
        version: this.CURRENT_VERSION,
      },
    };
  }

  /**
   * Calls Groq chat completion with JSON mode and bounded retry.
   */
  private async executeGroqAnalysis(call: any, transcript: string): Promise<StructuredAiLeadAnalysis> {
    // Intelligent chunking / trimming for large transcripts (> 6000 chars)
    let processedTranscript = transcript;
    if (transcript.length > 6000) {
      const startPortion = transcript.slice(0, 2500);
      const endPortion = transcript.slice(-3500);
      processedTranscript = `${startPortion}\n\n... [middle dialogue truncated for token bounds] ...\n\n${endPortion}`;
    }

    const systemPrompt = `You are the India Calling Enterprise Sales Intelligence & Lead Qualification Engine.
Analyze the provided telephone call transcript between an AI voice representative and a customer.
Produce a comprehensive natural-language narrative analysis and structured intelligence in strictly valid JSON format conforming to the exact schema provided below.

MANDATORY RULES:
1. COMPREHENSIVE PARAGRAPH ANALYSIS:
   - Generate a detailed, highly readable narrative paragraph (4 to 8 cohesive sentences) explaining the entire conversation from start to finish.
   - Do NOT use bullet points or raw key-value pairs in the paragraph.
   - Cover:
     * What the customer said and their tone.
     * Why the call took place (outreach purpose or customer enquiry).
     * The customer's specific requirements, interests, or questions (e.g. plot size, course, budget, timing).
     * Any objections, hesitations, or concerns raised.
     * The exact answers or explanations given by the AI agent.
     * The customer's final attitude, decision, or hesitation.
     * Any commitments made by either side (e.g. callback, transfer to sales, site visit).
     * Next steps agreed upon.
   - Write in professional, clear business English (incorporating native context if Hindi/Hinglish terms were spoken).

2. STRICT LEAD CLASSIFICATION (ONE OF FOUR CATEGORIES):
   - "HOT": Customer showed strong buying intent, asked for pricing/quotes/demo/admission, agreed to a visit/meeting, or explicitly requested a sales callback or live transfer.
   - "WARM": Customer showed positive interest, asked exploratory questions, requested brochure or details, but postponed decision, was temporarily busy, or needs more time.
   - "COLD": Customer explicitly declined, said "not interested", said wrong number, or rejected the offering.
   - "INSUFFICIENT INFORMATION": Dialogue was truncated, dropped immediately, silence, or lacked substance to evaluate sales intent.
   - You MUST provide a 1-2 sentence "classification_reasoning" explaining exactly WHY it received this classification.

3. SENTIMENT & INTENT:
   - customer_sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE" | "MIXED"
   - sentiment_reasoning: 1 concise sentence explaining the sentiment.
   - detected_intent: A clear, human-readable phrase describing the customer's goal (e.g. "Residential Plot Investment Inquiry", "Admission Fees Enquiry", "Requested Callback Later").

4. CALLBACK / BUSY DETECTION:
   - callback_requested: true if the customer mentioned being busy ("driving", "in meeting", "call later", "call after 1 hour", "busy right now"), or explicitly requested a callback.
   - callback_time_requested: text of when they want a callback (e.g. "after 1 hour", "tomorrow morning", "5 PM") or null.

5. JSON SCHEMA TO RETURN:
{
  "comprehensive_paragraph": "detailed 4-8 sentence narrative paragraph",
  "classification": "HOT" | "WARM" | "COLD" | "INSUFFICIENT INFORMATION",
  "classification_reasoning": "1-2 sentence explanation",
  "customer_sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE" | "MIXED",
  "sentiment_reasoning": "1 sentence explanation",
  "detected_intent": "concise intent phrase",
  "confidence": 0.00 to 1.00,
  "customer": {
    "name": string or null,
    "phone": string or null,
    "email": string or null,
    "company": string or null,
    "location": string or null
  },
  "interest": {
    "primary_intent": string or null,
    "specific_use_case": string or null,
    "budget_mentioned": string or null,
    "timeline": string or null,
    "product_or_service": string or null,
    "requirements": string[],
    "budget": string or null,
    "location": string or null
  },
  "sales": {
    "recommended_next_action": "clear actionable next step for sales rep",
    "follow_up_required": true/false,
    "follow_up_notes": "guidance for sales representative",
    "callback_requested": true/false,
    "callback_time_requested": string or null,
    "callback_reason": string or null
  }
}`;

    const userPrompt = `CALL CONTEXT:
Call ID: ${call.id}
Recipient Phone: ${call.recipient_phone || 'Unknown'}
Call Duration: ${call.duration_seconds || 0} seconds
Call Termination: ${call.termination_reason || 'Normal'}

TRANSCRIPT:
${processedTranscript}`;

    let parsed: any = null;
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts && !parsed) {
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

        if (!result.content) {
          throw new Error('Groq returned empty response');
        }

        parsed = JSON.parse(result.content.trim());
      } catch (parseErr: any) {
        if (attempts >= maxAttempts) {
          throw new Error(`Failed to obtain valid JSON from Groq: ${parseErr.message}`);
        }
      }
    }

    // Validate and sanitize parsed output
    const validClassifications = ['HOT', 'WARM', 'COLD', 'INSUFFICIENT INFORMATION'];
    let classification: 'HOT' | 'WARM' | 'COLD' | 'INSUFFICIENT INFORMATION' = (parsed.classification || parsed.lead_temperature || '').toUpperCase();
    if (!validClassifications.includes(classification)) {
      classification = 'INSUFFICIENT INFORMATION';
    }

    const confidence = typeof parsed.confidence === 'number'
      ? Math.max(0, Math.min(1, parsed.confidence))
      : (classification === 'HOT' ? 0.90 : classification === 'WARM' ? 0.75 : classification === 'COLD' ? 0.85 : 0.40);

    const validSentiments = ['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'MIXED'];
    let sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED' = (parsed.customer_sentiment || '').toUpperCase();
    if (!validSentiments.includes(sentiment)) {
      sentiment = classification === 'HOT' ? 'POSITIVE' : classification === 'COLD' ? 'NEGATIVE' : 'NEUTRAL';
    }

    const narrative = (parsed.comprehensive_paragraph || '').trim() ||
      `The conversation was analyzed. The customer expressed interest regarding ${parsed.interest?.primary_intent || 'the offering'}. The sales representative provided guidance accordingly.`;

    const classificationReasoning = (parsed.classification_reasoning || '').trim() ||
      (classification === 'HOT' ? 'Strong buying signals and explicit interest were identified.' :
       classification === 'WARM' ? 'Exploratory queries and openness to communication were noted.' :
       classification === 'COLD' ? 'Explicit rejection or lack of fit indicated.' :
       'Insufficient conversational substance to evaluate lead potential.');

    const detectedIntent = (parsed.detected_intent || parsed.interest?.primary_intent || 'General Inquiry').trim();

    const callbackRequested = Boolean(
      parsed.sales?.callback_requested ||
      /busy|later|callback|call\s+back|driving|meeting/i.test(transcript)
    );

    return {
      schema_version: this.CURRENT_VERSION,
      call_id: call.id,
      organization_id: call.organization_id,
      campaign_id: call.campaign_id || null,
      lead_qualified: Boolean(classification === 'HOT' || classification === 'WARM'),
      lead_temperature: classification,
      confidence: parseFloat(confidence.toFixed(2)),
      comprehensive_paragraph: narrative,
      classification,
      classification_reasoning: classificationReasoning,
      customer_sentiment: sentiment,
      sentiment_reasoning: parsed.sentiment_reasoning || `Customer demonstrated ${sentiment.toLowerCase()} engagement during the interaction.`,
      detected_intent: detectedIntent,
      customer: {
        name: parsed.customer?.name || null,
        phone: parsed.customer?.phone || call.recipient_phone || null,
        email: parsed.customer?.email || null,
        company: parsed.customer?.company || null,
        location: parsed.customer?.location || parsed.interest?.location || null,
      },
      interest: {
        primary_intent: detectedIntent,
        specific_use_case: parsed.interest?.specific_use_case || (Array.isArray(parsed.interest?.requirements) ? parsed.interest.requirements.join(', ') : null),
        budget_mentioned: parsed.interest?.budget_mentioned || parsed.interest?.budget || null,
        timeline: parsed.interest?.timeline || null,
        product_or_service: parsed.interest?.product_or_service || detectedIntent,
        requirements: Array.isArray(parsed.interest?.requirements) ? parsed.interest.requirements : [],
        budget: parsed.interest?.budget || parsed.interest?.budget_mentioned || null,
        location: parsed.interest?.location || parsed.customer?.location || null,
      },
      conversation_analysis: {
        summary: narrative,
        key_objections: Array.isArray(parsed.conversation_analysis?.key_objections) ? parsed.conversation_analysis.key_objections : [],
        buying_signals: Array.isArray(parsed.conversation_analysis?.buying_signals) ? parsed.conversation_analysis.buying_signals : [],
        customer_sentiment: sentiment,
        sentiment_reasoning: parsed.sentiment_reasoning,
        objections: Array.isArray(parsed.conversation_analysis?.objections) ? parsed.conversation_analysis.objections : [],
        questions: Array.isArray(parsed.conversation_analysis?.questions) ? parsed.conversation_analysis.questions : [],
      },
      sales: {
        recommended_next_action: parsed.sales?.recommended_next_action || (classification === 'HOT' ? 'Immediate priority sales callback' : 'Standard nurture sequence'),
        follow_up_required: Boolean(parsed.sales?.follow_up_required ?? (classification === 'HOT' || classification === 'WARM')),
        follow_up_notes: parsed.sales?.follow_up_notes || '',
        callback_requested: callbackRequested,
        callback_time_requested: parsed.sales?.callback_time_requested || null,
        callback_reason: parsed.sales?.callback_reason || (callbackRequested ? 'Customer was busy or requested later follow-up' : null),
      },
      analysis_status: 'COMPLETED',
      model_metadata: {
        model: 'groq/openai/gpt-oss-20b',
        analyzed_at: new Date().toISOString(),
        version: this.CURRENT_VERSION,
      },
    };
  }

  /**
   * Persists analysis into transcript_lead_analyses and syncs to public.leads and public.call_records idempotently.
   */
  private async persistAnalysis(call: any, analysis: StructuredAiLeadAnalysis): Promise<void> {
    let phone = analysis.customer.phone || call.recipient_phone;
    if (phone) {
      try {
        phone = telecomCompliance.normalizeIndiaPhone(phone);
      } catch {
        phone = String(phone).trim();
      }
    }
    const name = analysis.customer.name || call.recipient_name || 'Prospect';

    let leadId = call.lead_id;

    // 1. Link or provision lead record for this campaign & organization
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
          `SELECT id, campaign_id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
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
        const qualStatus = ['HOT', 'WARM', 'COLD'].includes(analysis.classification) ? analysis.classification : 'UNQUALIFIED';
        const initialScore = analysis.classification === 'HOT' ? 85 : analysis.classification === 'WARM' ? 50 : 20;
        await db.query(
          `INSERT INTO public.leads (
            id, organization_id, campaign_id, full_name, phone_e164, email,
            status, qualification_status, lead_temperature, score, ai_confidence, company, location,
            recommended_next_action, follow_up_required, follow_up_status,
            ai_analysis, last_analyzed_call_id, ai_analysis_status, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'PENDING', $16, $17, 'COMPLETED', NOW(), NOW())`,
          [
            leadId,
            call.organization_id,
            call.campaign_id || null,
            name,
            phone,
            analysis.customer.email,
            analysis.lead_qualified ? 'QUALIFIED' : (analysis.classification === 'COLD' ? 'NOT_INTERESTED' : 'CONTACTED'),
            qualStatus,
            analysis.classification,
            initialScore,
            analysis.confidence,
            analysis.customer.company,
            analysis.interest.location,
            analysis.sales.recommended_next_action,
            analysis.sales.follow_up_required,
            JSON.stringify(analysis),
            call.id,
          ]
        );
      }

      if (leadId) {
        await db.query(
          `UPDATE public.call_records SET lead_id = $1 WHERE id = $2 AND (lead_id IS NULL OR lead_id <> $1)`,
          [leadId, call.id]
        );
      }
    }

    // 2. If lead already existed, update its AI intelligence fields
    if (leadId) {
      await db.query(
        `UPDATE public.leads SET
          full_name = CASE WHEN full_name = 'Prospect' AND $1::text <> 'Prospect' THEN $1::text ELSE full_name END,
          email = COALESCE($2::text, email),
          company = COALESCE($3::text, company),
          location = COALESCE($4::text, location),
          lead_temperature = $5::varchar,
          score = CASE 
            WHEN $5::varchar = 'HOT' AND (score IS NULL OR score < 70) THEN 85
            WHEN $5::varchar = 'WARM' AND (score IS NULL OR score < 40) THEN 50
            WHEN $5::varchar = 'COLD' AND (score IS NULL OR score > 30) THEN 20
            ELSE COALESCE(score, 0)
          END,
          ai_confidence = $6::numeric,
          qualification_status = CASE WHEN $5::varchar IN ('HOT', 'WARM', 'COLD') THEN $5::varchar ELSE 'UNQUALIFIED' END,
          status = CASE 
            WHEN $5::varchar = 'HOT' THEN 'QUALIFIED' 
            WHEN $5::varchar = 'WARM' THEN 'INTERESTED' 
            WHEN $5::varchar = 'COLD' THEN 'NOT_INTERESTED' 
            ELSE status 
          END,
          recommended_next_action = $7::text,
          follow_up_required = $8::boolean,
          ai_analysis = $9::jsonb,
          last_analyzed_call_id = $10::text,
          ai_analysis_status = 'COMPLETED',
          updated_at = NOW()
        WHERE id = $11::text`,
        [
          name,
          analysis.customer.email,
          analysis.customer.company,
          analysis.interest.location,
          analysis.classification,
          analysis.confidence,
          analysis.sales.recommended_next_action,
          analysis.sales.follow_up_required,
          JSON.stringify(analysis),
          call.id,
          leadId,
        ]
      );
    }

    // 3. Upsert into transcript_lead_analyses
    await db.query(
      `INSERT INTO public.transcript_lead_analyses (
        call_id, organization_id, campaign_id, lead_id, analysis_version,
        lead_qualified, lead_temperature, confidence, customer, interest,
        conversation_analysis, sales, structured_output, status, analyzed_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'COMPLETED', NOW(), NOW())
      ON CONFLICT (call_id, analysis_version) DO UPDATE SET
        lead_id = EXCLUDED.lead_id,
        lead_qualified = EXCLUDED.lead_qualified,
        lead_temperature = EXCLUDED.lead_temperature,
        confidence = EXCLUDED.confidence,
        customer = EXCLUDED.customer,
        interest = EXCLUDED.interest,
        conversation_analysis = EXCLUDED.conversation_analysis,
        sales = EXCLUDED.sales,
        structured_output = EXCLUDED.structured_output,
        status = 'COMPLETED',
        analyzed_at = NOW(),
        updated_at = NOW()`,
      [
        call.id,
        call.organization_id,
        call.campaign_id || null,
        leadId || null,
        analysis.schema_version,
        analysis.lead_qualified,
        analysis.classification,
        analysis.confidence,
        JSON.stringify(analysis.customer),
        JSON.stringify(analysis.interest),
        JSON.stringify({
          ...analysis.conversation_analysis,
          summary: analysis.comprehensive_paragraph,
          comprehensive_paragraph: analysis.comprehensive_paragraph,
          classification_reasoning: analysis.classification_reasoning,
          customer_sentiment: analysis.customer_sentiment,
          sentiment_reasoning: analysis.sentiment_reasoning,
          detected_intent: analysis.detected_intent,
        }),
        JSON.stringify(analysis.sales),
        JSON.stringify(analysis),
      ]
    );

    // 4. Update public.call_records with comprehensive paragraph, classification, and sentiment
    await db.query(
      `UPDATE public.call_records SET
        summary = $1,
        qualification_status = $2,
        sentiment = $3,
        intent = $4,
        extraction_data = $5,
        lead_id = COALESCE(lead_id, $6),
        updated_at = NOW()
      WHERE id = $7`,
      [
        analysis.comprehensive_paragraph,
        analysis.classification,
        analysis.customer_sentiment,
        analysis.detected_intent,
        JSON.stringify({
          comprehensive_paragraph: analysis.comprehensive_paragraph,
          classification: analysis.classification,
          classification_reasoning: analysis.classification_reasoning,
          customer_sentiment: analysis.customer_sentiment,
          sentiment_reasoning: analysis.sentiment_reasoning,
          detected_intent: analysis.detected_intent,
          recommended_next_action: analysis.sales.recommended_next_action,
          interest: analysis.interest,
          customer: analysis.customer,
          sales: analysis.sales,
        }),
        leadId || null,
        call.id,
      ]
    );

    // 5. Automatic Callback Scheduling (Part 5: Busy / Reschedule Detection)
    if (analysis.sales.callback_requested && phone) {
      try {
        await callbackScheduler.scheduleBusyCallback({
          organizationId: call.organization_id,
          callRecordId: call.id,
          leadId: leadId || null,
          agentId: call.agent_id || null,
          attendeeName: name,
          attendeePhone: phone,
          requestedTimeString: analysis.sales.callback_time_requested,
          reason: analysis.sales.callback_reason || 'Prospect requested callback / indicated busy',
          notes: `Automatic callback scheduled from AI transcript analysis. Recommended action: ${analysis.sales.recommended_next_action}`,
        });
      } catch (cbErr: any) {
        console.warn(`[AiLeadAnalysisService] Auto-callback scheduling note:`, cbErr.message);
      }
    }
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
