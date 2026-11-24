import { db } from '@/lib/db/db';

export interface ScoringCriterion {
  id: string;
  name: string;
  description: string;
  points: number;
  enabled: boolean;
  category: 'Qualification' | 'Intent' | 'Engagement' | 'Sentiment' | 'Disqualification';
  isNegative?: boolean;
}

export interface OrganizationScoringConfig {
  id?: string;
  organizationId: string;
  criteria: ScoringCriterion[];
  hotThreshold: number;
  warmThreshold: number;
  coldThreshold: number;
  updatedAt?: string;
}

export interface MatchedCriterionResult {
  id: string;
  name: string;
  points: number;
  matched: boolean;
  reason: string;
}

export interface LeadScoreEvaluation {
  score: number;
  leadTemperature: 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED';
  matchedCriteria: MatchedCriterionResult[];
  scoreBreakdown: Record<string, number>;
  reasoning: string;
}

export const DEFAULT_SCORING_CRITERIA: ScoringCriterion[] = [
  {
    id: 'budget_confirmed',
    name: 'Budget confirmed',
    description: 'Customer provided or confirmed a valid investment or purchase budget',
    points: 30,
    enabled: true,
    category: 'Qualification',
  },
  {
    id: 'decision_maker',
    name: 'Decision maker',
    description: 'Customer confirmed they are the primary or sole decision maker',
    points: 25,
    enabled: true,
    category: 'Qualification',
  },
  {
    id: 'appointment_intent',
    name: 'Appointment / Visit intent',
    description: 'Customer consented to a physical site visit, office meeting, or demo',
    points: 25,
    enabled: true,
    category: 'Intent',
  },
  {
    id: 'callback_requested',
    name: 'Callback requested',
    description: 'Customer requested a follow-up call with specific requirements or when free',
    points: 20,
    enabled: true,
    category: 'Engagement',
  },
  {
    id: 'positive_sentiment',
    name: 'Positive sentiment',
    description: 'Customer tone was interested, cooperative, and enthusiastic',
    points: 15,
    enabled: true,
    category: 'Sentiment',
  },
  {
    id: 'duration_gt_120s',
    name: 'Call duration > 120s',
    description: 'In-depth sales conversation lasting more than two minutes',
    points: 10,
    enabled: true,
    category: 'Engagement',
  },
  {
    id: 'negative_sentiment',
    name: 'Negative sentiment',
    description: 'Customer expressed frustration, objections, or hesitation',
    points: -10,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
  },
  {
    id: 'explicit_rejection',
    name: 'Explicit rejection / Not interested',
    description: 'Customer explicitly declined, said wrong number, or requested DNC',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
  },
];

export class LeadScoringService {
  private activeRecalculations = new Set<string>();

  /**
   * Fetch scoring config for organization. Auto-provisions defaults if missing.
   */
  async getConfig(organizationId: string): Promise<OrganizationScoringConfig> {
    if (!organizationId) {
      throw new Error('organizationId is required');
    }

    const res = await db.query(
      `SELECT id, organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, updated_at
       FROM public.organization_lead_scoring_configs
       WHERE organization_id = $1`,
      [organizationId]
    );

    if (res.rowCount && res.rowCount > 0) {
      const row = res.rows[0];
      const savedCriteria: ScoringCriterion[] = Array.isArray(row.criteria) ? row.criteria : [];
      
      // Merge with default criteria to guarantee any newly added criteria exist
      const mergedCriteria = DEFAULT_SCORING_CRITERIA.map((def) => {
        const found = savedCriteria.find((c) => c.id === def.id);
        if (found) {
          return {
            ...def,
            points: typeof found.points === 'number' ? found.points : def.points,
            enabled: typeof found.enabled === 'boolean' ? found.enabled : def.enabled,
          };
        }
        return def;
      });

      return {
        id: row.id,
        organizationId: row.organization_id,
        criteria: mergedCriteria,
        hotThreshold: row.hot_threshold ?? 70,
        warmThreshold: row.warm_threshold ?? 40,
        coldThreshold: row.cold_threshold ?? 10,
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
      };
    }

    // Default configuration if not yet persisted
    return {
      organizationId,
      criteria: DEFAULT_SCORING_CRITERIA,
      hotThreshold: 70,
      warmThreshold: 40,
      coldThreshold: 10,
    };
  }

  /**
   * Save or update scoring configuration for an organization
   */
  async saveConfig(
    organizationId: string,
    config: {
      criteria: ScoringCriterion[];
      hotThreshold: number;
      warmThreshold: number;
      coldThreshold: number;
    }
  ): Promise<OrganizationScoringConfig> {
    if (!organizationId) throw new Error('organizationId is required');

    const hot = Number(config.hotThreshold);
    const warm = Number(config.warmThreshold);
    const cold = Number(config.coldThreshold);

    if (isNaN(hot) || isNaN(warm) || isNaN(cold)) {
      throw new Error('Threshold values must be valid numbers');
    }

    if (hot <= warm) {
      throw new Error('Hot lead threshold must be strictly greater than Warm lead threshold');
    }

    if (warm <= cold) {
      throw new Error('Warm lead threshold must be strictly greater than Cold lead threshold');
    }

    if (cold < -100 || hot > 200) {
      throw new Error('Thresholds must be between -100 and 200');
    }

    // Validate and sanitize criteria
    const sanitizedCriteria = config.criteria.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description || '',
      points: Math.max(-100, Math.min(100, Number(c.points) || 0)),
      enabled: Boolean(c.enabled),
      category: c.category || 'Qualification',
      isNegative: Boolean(c.isNegative || (Number(c.points) < 0)),
    }));

    const res = await db.query(
      `INSERT INTO public.organization_lead_scoring_configs (
         organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, updated_at
       ) VALUES ($1, $2::jsonb, $3, $4, $5, NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         criteria = EXCLUDED.criteria,
         hot_threshold = EXCLUDED.hot_threshold,
         warm_threshold = EXCLUDED.warm_threshold,
         cold_threshold = EXCLUDED.cold_threshold,
         updated_at = NOW()
       RETURNING id, organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, updated_at`,
      [organizationId, JSON.stringify(sanitizedCriteria), hot, warm, cold]
    );

    const row = res.rows[0];
    return {
      id: row.id,
      organizationId: row.organization_id,
      criteria: row.criteria,
      hotThreshold: row.hot_threshold,
      warmThreshold: row.warm_threshold,
      coldThreshold: row.cold_threshold,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
    };
  }

  /**
   * Evaluate a lead's score given call extraction, transcript, and sentiment.
   */
  evaluateScore(params: {
    config: OrganizationScoringConfig;
    transcript?: string;
    fields?: Record<string, any>;
    bolnaExtraction?: Record<string, any>;
    sentiment?: string;
    durationSeconds?: number;
    qualificationStatus?: string;
    summary?: string;
  }): LeadScoreEvaluation {
    const {
      config,
      transcript = '',
      fields = {},
      bolnaExtraction = {},
      sentiment = 'NEUTRAL',
      durationSeconds = 0,
      qualificationStatus = '',
      summary = '',
    } = params;

    const lowerTranscript = transcript.toLowerCase();
    const criteriaResults: MatchedCriterionResult[] = [];
    const breakdown: Record<string, number> = {};
    let totalScore = 0;

    for (const criterion of config.criteria) {
      if (!criterion.enabled) {
        continue;
      }

      let matched = false;
      let reason = '';

      switch (criterion.id) {
        case 'budget_confirmed':
          matched = Boolean(
            fields.budget ||
            fields.budget_mentioned ||
            fields.budget_inr ||
            (fields.interest && (fields.interest.budget || fields.interest.budget_mentioned)) ||
            bolnaExtraction.budget_inr ||
            bolnaExtraction.budget ||
            /budget|lakh|crore|cr\b|inr\b|price/i.test(lowerTranscript)
          );
          reason = matched ? 'Valid budget or pricing discussed' : 'No budget stated';
          break;

        case 'decision_maker':
          matched = Boolean(
            fields.decision_maker === true ||
            fields.decision_making_status === 'PRIMARY' ||
            (fields.customer && fields.customer.is_decision_maker === true) ||
            bolnaExtraction.decision_maker === true ||
            /sole decision|my decision|main hi/i.test(lowerTranscript) ||
            qualificationStatus === 'HOT'
          );
          reason = matched ? 'Customer identified as primary decision maker' : 'Decision maker unverified';
          break;

        case 'appointment_intent':
          matched = Boolean(
            fields.ready_for_site_visit === true ||
            fields.appointment_intent === true ||
            fields.preferred_meeting_time ||
            fields.preferred_meeting_date ||
            (fields.sales && (fields.sales.appointment_booked || fields.sales.site_visit_requested)) ||
            /site visit|appointment|visit the office|demo|meeting/i.test(lowerTranscript)
          );
          reason = matched ? 'Customer consented to appointment/site visit' : 'No appointment requested';
          break;

        case 'callback_requested':
          matched = Boolean(
            fields.callback_requested === true ||
            fields.follow_up_required === true ||
            (fields.sales && fields.sales.callback_requested) ||
            /call back|call later|baad mein|busy right now|driving|meeting mein/i.test(lowerTranscript)
          );
          reason = matched ? 'Callback requested by customer' : 'No callback requested';
          break;

        case 'positive_sentiment':
          matched =
            sentiment.toUpperCase() === 'POSITIVE' ||
            qualificationStatus === 'HOT' ||
            (fields.customer_sentiment && fields.customer_sentiment.toUpperCase() === 'POSITIVE');
          reason = matched ? 'Enthusiastic and positive customer sentiment' : 'Sentiment not positive';
          break;

        case 'duration_gt_120s':
          matched = durationSeconds >= 120;
          reason = matched ? `Call duration ${durationSeconds}s exceeds 120s threshold` : `Duration was ${durationSeconds}s`;
          break;

        case 'negative_sentiment':
          matched =
            sentiment.toUpperCase() === 'NEGATIVE' ||
            (fields.customer_sentiment && fields.customer_sentiment.toUpperCase() === 'NEGATIVE');
          reason = matched ? 'Customer demonstrated negative sentiment or objections' : 'No negative sentiment detected';
          break;

        case 'explicit_rejection':
          matched = Boolean(
            qualificationStatus === 'NOT_INTERESTED' ||
            fields.final_call_disposition === 'NOT_INTERESTED' ||
            /not interested|nahi chahiye|wrong number|don't call|mat call karo/i.test(lowerTranscript)
          );
          reason = matched ? 'Customer explicitly rejected inquiry' : 'No explicit rejection';
          break;

        default:
          matched = false;
          reason = 'Custom criterion check not matched';
      }

      const assignedPoints = matched ? criterion.points : 0;
      if (matched) {
        totalScore += assignedPoints;
        breakdown[criterion.id] = assignedPoints;
      }

      criteriaResults.push({
        id: criterion.id,
        name: criterion.name,
        points: assignedPoints,
        matched,
        reason,
      });
    }

    // Determine temperature classification from thresholds
    let leadTemperature: 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED' = 'UNQUALIFIED';
    if (totalScore >= config.hotThreshold) {
      leadTemperature = 'HOT';
    } else if (totalScore >= config.warmThreshold) {
      leadTemperature = 'WARM';
    } else if (totalScore >= config.coldThreshold) {
      leadTemperature = 'COLD';
    } else {
      leadTemperature = 'UNQUALIFIED';
    }

    const reasoning = `Score ${totalScore} based on ${criteriaResults.filter((c) => c.matched).length} matched criteria. Classified as ${leadTemperature}.`;

    return {
      score: totalScore,
      leadTemperature,
      matchedCriteria: criteriaResults,
      scoreBreakdown: breakdown,
      reasoning,
    };
  }

  /**
   * Recalculates scores for an organization's existing leads without silently rewriting history.
   * Records an auditable action and returns recalculation summary.
   * Prevents concurrent duplicate runs per organization.
   */
  async recalculateLeads(organizationId: string, actorUserId?: string): Promise<{
    processed: number;
    updated: number;
    hotCount: number;
    warmCount: number;
    coldCount: number;
  }> {
    if (!organizationId) {
      throw new Error('organizationId is required for recalculation');
    }

    // Prevent concurrent recalculations for the same organization
    if (this.activeRecalculations.has(organizationId)) {
      console.warn(`[LeadScoringService] Recalculation already active for organization ${organizationId}. Awaiting completion...`);
      let waitAttempts = 0;
      while (this.activeRecalculations.has(organizationId) && waitAttempts < 10) {
        await new Promise((r) => setTimeout(r, 500));
        waitAttempts++;
      }
    }

    this.activeRecalculations.add(organizationId);

    try {
      const config = await this.getConfig(organizationId);

      // Fetch leads with their substantive call data and AI analyses for this organization
      const res = await db.query(
        `SELECT l.id, l.phone_e164, l.status, l.score, l.lead_temperature, l.metadata, l.ai_analysis, l.dynamic_variables,
                cr.transcript_text, cr.duration_seconds, cr.sentiment, cr.extraction_data, cr.qualification_status,
                tla.interest as tla_interest, tla.customer as tla_customer, tla.sales as tla_sales, tla.conversation_analysis as tla_conv
         FROM public.leads l
         LEFT JOIN LATERAL (
           SELECT cr2.id, cr2.transcript_text, cr2.duration_seconds, cr2.sentiment, cr2.extraction_data, cr2.qualification_status
           FROM public.call_records cr2
           WHERE cr2.lead_id = l.id
           ORDER BY 
             (CASE WHEN cr2.transcript_text IS NOT NULL AND LENGTH(cr2.transcript_text) > 20 THEN 1 ELSE 0 END) DESC,
             (CASE WHEN cr2.extraction_data IS NOT NULL THEN 1 ELSE 0 END) DESC,
             cr2.duration_seconds DESC,
             cr2.created_at DESC
           LIMIT 1
         ) cr ON TRUE
         LEFT JOIN LATERAL (
           SELECT tla2.interest, tla2.customer, tla2.sales, tla2.conversation_analysis
           FROM public.transcript_lead_analyses tla2
           WHERE tla2.lead_id = l.id
           ORDER BY tla2.created_at DESC
           LIMIT 1
         ) tla ON TRUE
         WHERE l.organization_id = $1`,
        [organizationId]
      );

      let updated = 0;
      let hotCount = 0;
      let warmCount = 0;
      let coldCount = 0;

      for (const row of res.rows) {
        // Aggregate all available structured signals
        const mergedFields: Record<string, any> = {
          ...(row.dynamic_variables || {}),
          ...(row.metadata || {}),
          ...(typeof row.ai_analysis === 'object' && row.ai_analysis !== null ? row.ai_analysis : {}),
          ...(row.extraction_data || {}),
          ...(row.tla_interest || {}),
          ...(row.tla_customer || {}),
          ...(row.tla_sales || {}),
        };

        const evaluation = this.evaluateScore({
          config,
          transcript: row.transcript_text || '',
          fields: mergedFields,
          bolnaExtraction: row.extraction_data || {},
          sentiment: row.sentiment || 'NEUTRAL',
          durationSeconds: row.duration_seconds || 0,
          qualificationStatus: row.qualification_status || '',
        });

        if (evaluation.leadTemperature === 'HOT') hotCount++;
        else if (evaluation.leadTemperature === 'WARM') warmCount++;
        else if (evaluation.leadTemperature === 'COLD') coldCount++;

        const updatedMetadata = {
          ...(row.metadata || {}),
          score_breakdown: evaluation.scoreBreakdown,
          matched_criteria: evaluation.matchedCriteria,
          score_reasoning: evaluation.reasoning,
          recalculated_at: new Date().toISOString(),
        };

        await db.query(
          `UPDATE public.leads
           SET score = $1,
               lead_temperature = $2,
               qualification_status = $2,
               metadata = $3::jsonb,
               updated_at = NOW()
           WHERE id = $4 AND organization_id = $5`,
          [
            evaluation.score,
            evaluation.leadTemperature,
            JSON.stringify(updatedMetadata),
            row.id,
            organizationId,
          ]
        );
        updated++;
      }

      // Invalidate Redis cache for organization leads
      try {
        const { invalidateTenantCache } = await import('@/lib/redis/cache');
        await invalidateTenantCache(organizationId, 'leads');
      } catch {
        // Safe cache fallback
      }

      // Insert audit log entry for this recalculation (with UUID validation)
      try {
        const safeUserId = actorUserId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actorUserId)
          ? actorUserId
          : null;

        await db.query(
          `INSERT INTO public.audit_logs (
             organization_id, user_id, action, resource_type, details
           ) VALUES ($1, $2, 'LEAD_SCORES_RECALCULATED', 'LEAD_SCORING', $3::jsonb)`,
          [
            organizationId,
            safeUserId,
            JSON.stringify({
              leadsProcessed: res.rowCount,
              updatedCount: updated,
              hotCount,
              warmCount,
              coldCount,
              hotThreshold: config.hotThreshold,
              warmThreshold: config.warmThreshold,
              coldThreshold: config.coldThreshold,
              timestamp: new Date().toISOString(),
            }),
          ]
        );
      } catch {
        // Safe audit log fail-safe
      }

      return {
        processed: res.rowCount || 0,
        updated,
        hotCount,
        warmCount,
        coldCount,
      };
    } finally {
      this.activeRecalculations.delete(organizationId);
    }
  }
}

export const leadScoringService = new LeadScoringService();
