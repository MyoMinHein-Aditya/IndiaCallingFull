import { db } from '@/lib/db/db';
import { cacheService } from '@/lib/redis/cache';

export type CriterionCategory =
  | 'Qualification'
  | 'Intent'
  | 'Engagement'
  | 'Sentiment'
  | 'Disqualification'
  | 'Custom';

export interface ScoringCriterion {
  id: string; // Stable internal identifier (e.g. 're_budget_match', 'crit_17955291823_a9b')
  name: string; // Editable business criterion key / name
  description: string; // What this criterion measures
  points: number; // Configurable weight / value (-100 to 100)
  enabled: boolean; // Enabled / disabled status
  category: CriterionCategory; // Classification category
  isNegative?: boolean; // Negative points signal
  matchingCondition?: string; // Comma-separated keywords or signals
  applicableDataType?: 'boolean' | 'string' | 'number';
  required?: boolean;
  displayOrder?: number;
  isCustom?: boolean; // User created
}

export interface OrganizationScoringConfig {
  id?: string;
  organizationId: string;
  industry?: string;
  criteria: ScoringCriterion[];
  hotThreshold: number;
  warmThreshold: number;
  coldThreshold: number;
  version?: number;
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

export type SupportedIndustry =
  | 'REAL_ESTATE'
  | 'EDUCATION'
  | 'FINANCE'
  | 'HEALTHCARE'
  | 'B2B'
  | 'DEFAULT';

export function normalizeIndustry(rawIndustry?: string | null): SupportedIndustry {
  if (!rawIndustry) return 'DEFAULT';
  const clean = rawIndustry.trim().toUpperCase().replace(/[\s\-_]+/g, '_');

  if (
    clean.includes('REAL_ESTATE') ||
    clean.includes('PROPERTY') ||
    clean.includes('HOUSING') ||
    clean.includes('REALT')
  ) {
    return 'REAL_ESTATE';
  }
  if (
    clean.includes('EDU') ||
    clean.includes('ACADEM') ||
    clean.includes('SCHOOL') ||
    clean.includes('COLLEGE') ||
    clean.includes('COURSE') ||
    clean.includes('LEARN')
  ) {
    return 'EDUCATION';
  }
  if (
    clean.includes('FINAN') ||
    clean.includes('BANK') ||
    clean.includes('LOAN') ||
    clean.includes('INSUR') ||
    clean.includes('WEALTH') ||
    clean.includes('INVEST') ||
    clean.includes('FINTECH')
  ) {
    return 'FINANCE';
  }
  if (
    clean.includes('HEALTH') ||
    clean.includes('HOSPITAL') ||
    clean.includes('CLINIC') ||
    clean.includes('DOCTOR') ||
    clean.includes('MEDICAL') ||
    clean.includes('PATIENT')
  ) {
    return 'HEALTHCARE';
  }
  if (
    clean.includes('B2B') ||
    clean.includes('SAAS') ||
    clean.includes('ENTERPRISE') ||
    clean.includes('PROFESSIONAL') ||
    clean.includes('CONSULT') ||
    clean.includes('CORPORATE')
  ) {
    return 'B2B';
  }
  return 'DEFAULT';
}

// ============================================================================
// INDUSTRY-SPECIFIC SCORING TEMPLATES
// ============================================================================

export const REAL_ESTATE_CRITERIA: ScoringCriterion[] = [
  {
    id: 're_budget_match',
    name: 'Budget Match',
    description: 'Customer specified and confirmed a property investment budget',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'budget, lakh, crore, cr, inr, price, pricing, payment, cost, cap',
    applicableDataType: 'string',
    displayOrder: 1,
  },
  {
    id: 're_plot_size',
    name: 'Property / Plot Size',
    description: 'Customer specified configuration, plot size, BHK, or square footage',
    points: 20,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'plot size, 2bhk, 3bhk, 4bhk, sqft, square feet, villa, floor, configuration, plot',
    applicableDataType: 'string',
    displayOrder: 2,
  },
  {
    id: 're_site_visit',
    name: 'Site Visit Request',
    description: 'Customer requested or consented to an on-site property inspection visit',
    points: 25,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'site visit, visit, dekhne aana, office visit, location visit, weekend visit',
    applicableDataType: 'boolean',
    displayOrder: 3,
  },
  {
    id: 're_purchase_timeline',
    name: 'Purchase Timeline',
    description: 'Customer plans to purchase or register within 30 to 60 days',
    points: 15,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'immediate, within 30 days, this month, ready to buy, urgent, ready possession',
    applicableDataType: 'string',
    displayOrder: 4,
  },
  {
    id: 're_decision_maker',
    name: 'Decision Maker',
    description: 'Customer confirmed they are the primary or sole buying authority',
    points: 15,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'sole decision, primary decision, self, myself, main hi, my family, own purchase',
    applicableDataType: 'boolean',
    displayOrder: 5,
  },
  {
    id: 're_callback_requested',
    name: 'Callback Requested',
    description: 'Customer requested follow-up call with detailed brochure or pricing',
    points: 10,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'call back, call later, connect tomorrow, send details on whatsapp',
    applicableDataType: 'boolean',
    displayOrder: 6,
  },
  {
    id: 're_positive_sentiment',
    name: 'Positive Sentiment',
    description: 'Customer displayed genuine interest, high intent, and cooperative tone',
    points: 10,
    enabled: true,
    category: 'Sentiment',
    matchingCondition: 'positive, enthusiastic, interested, cooperative',
    applicableDataType: 'boolean',
    displayOrder: 7,
  },
  {
    id: 're_negative_sentiment',
    name: 'Price / Location Objections',
    description: 'Customer expressed budget hesitation or location objections',
    points: -15,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
    matchingCondition: 'too expensive, out of budget, location far, not right now',
    applicableDataType: 'boolean',
    displayOrder: 8,
  },
  {
    id: 're_explicit_rejection',
    name: 'Explicit Rejection / DNC',
    description: 'Customer explicitly declined inquiry, wrong number, or requested DNC',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
    matchingCondition: 'not interested, wrong number, don\'t call, nahi chahiye, mat call karo',
    applicableDataType: 'boolean',
    displayOrder: 9,
  },
];

export const EDUCATION_CRITERIA: ScoringCriterion[] = [
  {
    id: 'edu_course_interest',
    name: 'Course Interest Confirmed',
    description: 'Student or prospect confirmed interest in specific course, curriculum, or certification',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'course, program, certification, batch, syllabus, training, degree, diploma, curriculum',
    applicableDataType: 'string',
    displayOrder: 1,
  },
  {
    id: 'edu_demo_class',
    name: 'Demo Class Request',
    description: 'Customer requested or agreed to attend a live trial session, demo, or webinar',
    points: 25,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'demo class, trial class, demo session, live class, webinar, attend demo, sample class',
    applicableDataType: 'boolean',
    displayOrder: 2,
  },
  {
    id: 'edu_fee_budget',
    name: 'Fee / Budget Readiness',
    description: 'Prospect reviewed fee structure, EMI options, or confirmed budget readiness',
    points: 20,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'fee, fees, tuition, installment, emi, budget, price, scholarship, payment',
    applicableDataType: 'string',
    displayOrder: 3,
  },
  {
    id: 'edu_enrollment_timeline',
    name: 'Enrollment Timeline',
    description: 'Prospect plans to enroll for the upcoming immediate batch',
    points: 15,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'immediate, next batch, this week, starting soon, ready to join, upcoming cohort',
    applicableDataType: 'string',
    displayOrder: 4,
  },
  {
    id: 'edu_decision_authority',
    name: 'Decision Authority (Student / Parent)',
    description: 'Confirmed student decision maker or sponsoring parent involved in the discussion',
    points: 15,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'student, parent, father, mother, myself, enrolling self, decision maker',
    applicableDataType: 'boolean',
    displayOrder: 5,
  },
  {
    id: 'edu_callback_requested',
    name: 'Admissions Callback Requested',
    description: 'Prospect requested academic counselor to follow up with details',
    points: 10,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'call back, call later, discuss with family, send brochure, connect evening',
    applicableDataType: 'boolean',
    displayOrder: 6,
  },
  {
    id: 'edu_positive_sentiment',
    name: 'Positive Learning Intent',
    description: 'Prospect asked insightful questions and showed high enthusiasm',
    points: 10,
    enabled: true,
    category: 'Sentiment',
    matchingCondition: 'positive, enthusiastic, curious, eager to learn',
    applicableDataType: 'boolean',
    displayOrder: 7,
  },
  {
    id: 'edu_negative_sentiment',
    name: 'Fee / Schedule Objections',
    description: 'Prospect expressed hesitation regarding course fees or schedule timing',
    points: -15,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
    matchingCondition: 'fees high, too costly, timing conflict, no time right now',
    applicableDataType: 'boolean',
    displayOrder: 8,
  },
  {
    id: 'edu_explicit_rejection',
    name: 'Explicit Rejection / Not Interested',
    description: 'Prospect explicitly declined course or stated already enrolled elsewhere',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
    matchingCondition: 'not interested, already enrolled, wrong number, don\'t call',
    applicableDataType: 'boolean',
    displayOrder: 9,
  },
];

export const FINANCE_CRITERIA: ScoringCriterion[] = [
  {
    id: 'fin_loan_requirement',
    name: 'Financing Requirement',
    description: 'Customer verified active requirement for personal/business loan or credit line',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'loan, financing, credit, capital, mortgage, borrowing, working capital, funds',
    applicableDataType: 'string',
    displayOrder: 1,
  },
  {
    id: 'fin_amount_specified',
    name: 'Requested Loan Amount',
    description: 'Customer stated specific loan requirement or credit limit range',
    points: 20,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'amount, lakh, crore, cr, inr, required funding, loan amount',
    applicableDataType: 'string',
    displayOrder: 2,
  },
  {
    id: 'fin_income_profile',
    name: 'Income / Business Profile Stated',
    description: 'Customer shared employment type, monthly salary, or business turnover',
    points: 20,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'salaried, business, turnover, salary, monthly income, employed, self employed',
    applicableDataType: 'string',
    displayOrder: 3,
  },
  {
    id: 'fin_application_intent',
    name: 'Immediate Application Intent',
    description: 'Customer agreed to submit KYC / bank statement documentation',
    points: 20,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'apply now, submit docs, send documents, proceed with application, share pan',
    applicableDataType: 'boolean',
    displayOrder: 4,
  },
  {
    id: 'fin_decision_authority',
    name: 'Primary Applicant Authority',
    description: 'Customer is primary applicant, business proprietor, or authorized partner',
    points: 15,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'primary applicant, proprietor, director, partner, myself',
    applicableDataType: 'boolean',
    displayOrder: 5,
  },
  {
    id: 'fin_callback_requested',
    name: 'Advisor Callback Requested',
    description: 'Customer requested loan advisor follow-up call with quotation',
    points: 10,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'call back, call later, send interest rates, advisor call',
    applicableDataType: 'boolean',
    displayOrder: 6,
  },
  {
    id: 'fin_positive_sentiment',
    name: 'Positive Sentiment',
    description: 'Customer demonstrated cooperation and answered qualification queries',
    points: 10,
    enabled: true,
    category: 'Sentiment',
    matchingCondition: 'cooperative, responsive, interested',
    applicableDataType: 'boolean',
    displayOrder: 7,
  },
  {
    id: 'fin_negative_sentiment',
    name: 'Rate / Tenure Objections',
    description: 'Customer raised objections over high interest rate or processing fee',
    points: -15,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
    matchingCondition: 'interest too high, charges high, terms not good, looking for low rate',
    applicableDataType: 'boolean',
    displayOrder: 8,
  },
  {
    id: 'fin_explicit_rejection',
    name: 'Explicit Rejection / DNC',
    description: 'Customer does not need credit or explicitly requested DNC',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
    matchingCondition: 'not interested, don\'t need loan, don\'t call, do not disturb',
    applicableDataType: 'boolean',
    displayOrder: 9,
  },
];

export const HEALTHCARE_CRITERIA: ScoringCriterion[] = [
  {
    id: 'health_treatment_interest',
    name: 'Treatment / Service Interest',
    description: 'Patient/customer inquired about specific treatment, surgery, or health checkup',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'treatment, procedure, surgery, checkup, test, consultation, symptoms, clinic, care',
    applicableDataType: 'string',
    displayOrder: 1,
  },
  {
    id: 'health_doctor_consultation',
    name: 'Doctor Consultation Request',
    description: 'Patient requested or consented to in-clinic or telemedicine consultation',
    points: 25,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'consultation, doctor appointment, visit clinic, book slot, meeting doctor, OPD',
    applicableDataType: 'boolean',
    displayOrder: 2,
  },
  {
    id: 'health_preferred_time',
    name: 'Preferred Appointment Time',
    description: 'Patient stated specific time preference, day, or weekend availability',
    points: 20,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'morning, evening, tomorrow, slot, saturday, preferred time, appointment time',
    applicableDataType: 'string',
    displayOrder: 3,
  },
  {
    id: 'health_decision_authority',
    name: 'Patient / Caregiver Authority',
    description: 'Patient or attending caregiver confirming clinical consultation',
    points: 15,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'self, patient, my father, my mother, spouse, caregiver, family',
    applicableDataType: 'boolean',
    displayOrder: 4,
  },
  {
    id: 'health_callback_requested',
    name: 'Clinic Coordinator Callback',
    description: 'Patient requested clinic staff to call back with directions or fee estimate',
    points: 10,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'call back, send location, send address, coordinator call',
    applicableDataType: 'boolean',
    displayOrder: 5,
  },
  {
    id: 'health_positive_sentiment',
    name: 'Positive Cooperation',
    description: 'Patient/caregiver was cooperative and responsive to clinical questions',
    points: 10,
    enabled: true,
    category: 'Sentiment',
    matchingCondition: 'polite, cooperative, appreciative, responsive',
    applicableDataType: 'boolean',
    displayOrder: 6,
  },
  {
    id: 'health_negative_sentiment',
    name: 'Distance / Cost Hesitation',
    description: 'Patient expressed hesitation regarding clinic distance or treatment cost',
    points: -15,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
    matchingCondition: 'too far, too costly, expensive, will consult family doctor',
    applicableDataType: 'boolean',
    displayOrder: 7,
  },
  {
    id: 'health_explicit_rejection',
    name: 'Explicit Rejection / Wrong Contact',
    description: 'Not looking for medical service or wrong contact number',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
    matchingCondition: 'not interested, wrong number, don\'t call, wrong inquiry',
    applicableDataType: 'boolean',
    displayOrder: 8,
  },
];

export const B2B_CRITERIA: ScoringCriterion[] = [
  {
    id: 'b2b_business_requirement',
    name: 'Business Requirement / Project Fit',
    description: 'Prospect confirmed specific enterprise workflow problem or project requirement',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'requirement, project, software, integration, enterprise, workflow, solution, problem',
    applicableDataType: 'string',
    displayOrder: 1,
  },
  {
    id: 'b2b_decision_authority',
    name: 'Decision Maker / Buying Authority',
    description: 'Prospect is Founder, CXO, VP, or department lead with procurement authority',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'founder, ceo, cto, vp, director, head of, decision maker, procurement lead',
    applicableDataType: 'boolean',
    displayOrder: 2,
  },
  {
    id: 'b2b_demo_request',
    name: 'Product Demo / Proposal Request',
    description: 'Prospect requested live solution demo, POC, or commercial pricing proposal',
    points: 20,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'demo, presentation, proposal, quotation, poc, meeting with team, commercial proposal',
    applicableDataType: 'boolean',
    displayOrder: 3,
  },
  {
    id: 'b2b_deal_budget',
    name: 'Deal Value / Budget Confirmed',
    description: 'Prospect discussed budget envelope, annual contract value, or licensing tier',
    points: 15,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'budget, contract, annual budget, pricing, licensing, deal value',
    applicableDataType: 'string',
    displayOrder: 4,
  },
  {
    id: 'b2b_buying_timeline',
    name: 'Procurement Timeline',
    description: 'Implementation targeted for this quarter or within 60 days',
    points: 15,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'this quarter, next month, immediate rollout, q1, q2, q3, q4, ready to implement',
    applicableDataType: 'string',
    displayOrder: 5,
  },
  {
    id: 'b2b_callback_requested',
    name: 'Follow-up Call Requested',
    description: 'Prospect requested solutions engineer to follow up with technical deck',
    points: 10,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'call back, send deck, connect next week, follow up, send email',
    applicableDataType: 'boolean',
    displayOrder: 6,
  },
  {
    id: 'b2b_positive_sentiment',
    name: 'Positive Sentiment',
    description: 'Prospect expressed positive interest in product capabilities',
    points: 10,
    enabled: true,
    category: 'Sentiment',
    matchingCondition: 'enthusiastic, interested, impressed, promising, value',
    applicableDataType: 'boolean',
    displayOrder: 7,
  },
  {
    id: 'b2b_negative_sentiment',
    name: 'Competitor / Complexity Objections',
    description: 'Prospect raised objections regarding existing vendor lock-in or migration complexity',
    points: -15,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
    matchingCondition: 'already using competitor, too complex, no bandwidth, not priority',
    applicableDataType: 'boolean',
    displayOrder: 8,
  },
  {
    id: 'b2b_explicit_rejection',
    name: 'Explicit Rejection / Disqualified',
    description: 'Prospect confirmed no organizational fit or requested removal',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
    matchingCondition: 'not interested, no need, not relevant, unsubscribe, don\'t call',
    applicableDataType: 'boolean',
    displayOrder: 9,
  },
];

export const DEFAULT_SCORING_CRITERIA: ScoringCriterion[] = [
  {
    id: 'budget_confirmed',
    name: 'Budget confirmed',
    description: 'Customer provided or confirmed a valid investment or purchase budget',
    points: 30,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'budget, lakh, crore, cr, inr, price, pricing, cost',
    displayOrder: 1,
  },
  {
    id: 'decision_maker',
    name: 'Decision maker',
    description: 'Customer confirmed they are the primary or sole decision maker',
    points: 25,
    enabled: true,
    category: 'Qualification',
    matchingCondition: 'decision maker, sole decision, primary decision, self, myself',
    displayOrder: 2,
  },
  {
    id: 'appointment_intent',
    name: 'Appointment / Visit intent',
    description: 'Customer consented to a physical site visit, office meeting, or demo',
    points: 25,
    enabled: true,
    category: 'Intent',
    matchingCondition: 'appointment, site visit, demo, meeting, visit',
    displayOrder: 3,
  },
  {
    id: 'callback_requested',
    name: 'Callback requested',
    description: 'Customer requested a follow-up call with specific requirements or when free',
    points: 20,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'call back, call later, connect tomorrow',
    displayOrder: 4,
  },
  {
    id: 'positive_sentiment',
    name: 'Positive sentiment',
    description: 'Customer tone was interested, cooperative, and enthusiastic',
    points: 15,
    enabled: true,
    category: 'Sentiment',
    matchingCondition: 'positive, enthusiastic, interested',
    displayOrder: 5,
  },
  {
    id: 'duration_gt_120s',
    name: 'Call duration > 120s',
    description: 'In-depth sales conversation lasting more than two minutes',
    points: 10,
    enabled: true,
    category: 'Engagement',
    matchingCondition: 'duration > 120s',
    displayOrder: 6,
  },
  {
    id: 'negative_sentiment',
    name: 'Negative sentiment',
    description: 'Customer expressed frustration, objections, or hesitation',
    points: -10,
    enabled: true,
    category: 'Sentiment',
    isNegative: true,
    matchingCondition: 'hesitation, objections, frustration',
    displayOrder: 7,
  },
  {
    id: 'explicit_rejection',
    name: 'Explicit rejection / Not interested',
    description: 'Customer explicitly declined, said wrong number, or requested DNC',
    points: -40,
    enabled: true,
    category: 'Disqualification',
    isNegative: true,
    matchingCondition: 'not interested, wrong number, don\'t call',
    displayOrder: 8,
  },
];

export function getIndustryTemplate(industry?: string | null): ScoringCriterion[] {
  const norm = normalizeIndustry(industry);
  switch (norm) {
    case 'REAL_ESTATE':
      return REAL_ESTATE_CRITERIA;
    case 'EDUCATION':
      return EDUCATION_CRITERIA;
    case 'FINANCE':
      return FINANCE_CRITERIA;
    case 'HEALTHCARE':
      return HEALTHCARE_CRITERIA;
    case 'B2B':
      return B2B_CRITERIA;
    default:
      return DEFAULT_SCORING_CRITERIA;
  }
}

export class LeadScoringService {
  private activeRecalculations = new Map<string, { promise: Promise<any>; timestamp: number }>();

  /**
   * Fetch scoring config for organization.
   * Auto-provisions using the organization's locked industry vertical if not yet configured.
   * Preserves existing custom configurations without overwriting them.
   */
  async getConfig(organizationId: string): Promise<OrganizationScoringConfig> {
    if (!organizationId) {
      throw new Error('organizationId is required');
    }

    const cacheKey = cacheService.buildCacheKey(organizationId, 'scoring_config');
    const cached = await cacheService.getCachedOrFetch(
      cacheKey,
      async () => {
        // 1. Fetch organization industry
        const orgRes = await db.query(
          `SELECT id, name, industry, business_category FROM public.organizations WHERE id = $1 LIMIT 1`,
          [organizationId]
        );
        const orgRow = orgRes.rows[0];
        const rawIndustry = orgRow?.industry || orgRow?.business_category || 'REAL_ESTATE';

        // 2. Fetch existing saved scoring config
        const res = await db.query(
          `SELECT id, organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, version, updated_at
           FROM public.organization_lead_scoring_configs
           WHERE organization_id = $1`,
          [organizationId]
        );

        if (res.rowCount && res.rowCount > 0) {
          const row = res.rows[0];
          const savedCriteria: ScoringCriterion[] = Array.isArray(row.criteria) ? row.criteria : [];

          // Preserve saved criteria keys, weights, and custom entries intact!
          const normalizedCriteria: ScoringCriterion[] = savedCriteria.map((c, idx) => ({
            id: c.id || `crit_${Date.now()}_${idx}`,
            name: c.name || 'Criterion',
            description: c.description || '',
            points: typeof c.points === 'number' ? c.points : 0,
            enabled: typeof c.enabled === 'boolean' ? c.enabled : true,
            category: (c.category as CriterionCategory) || 'Qualification',
            isNegative: Boolean(c.isNegative || Number(c.points) < 0),
            matchingCondition: c.matchingCondition || '',
            applicableDataType: c.applicableDataType || 'string',
            required: Boolean(c.required),
            displayOrder: typeof c.displayOrder === 'number' ? c.displayOrder : idx + 1,
            isCustom: Boolean(c.isCustom),
          }));

          return {
            id: row.id,
            organizationId: row.organization_id,
            industry: rawIndustry,
            criteria: normalizedCriteria,
            hotThreshold: row.hot_threshold ?? 70,
            warmThreshold: row.warm_threshold ?? 40,
            coldThreshold: row.cold_threshold ?? 10,
            version: row.version ?? 1,
            updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
          };
        }

        // 3. Auto-initialize with industry-specific scoring template
        const template = getIndustryTemplate(rawIndustry);
        const initialCriteria = template.map((c, idx) => ({
          ...c,
          displayOrder: idx + 1,
        }));

        // Persist initial configuration idempotently
        const insertRes = await db.query(
          `INSERT INTO public.organization_lead_scoring_configs (
             organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, version, updated_at
           ) VALUES ($1, $2::jsonb, 70, 40, 10, 1, NOW())
           ON CONFLICT (organization_id) DO UPDATE SET
             updated_at = NOW()
           RETURNING id, organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, version, updated_at`,
          [organizationId, JSON.stringify(initialCriteria)]
        );

        const inserted = insertRes.rows[0];
        return {
          id: inserted.id,
          organizationId: inserted.organization_id,
          industry: rawIndustry,
          criteria: inserted.criteria,
          hotThreshold: inserted.hot_threshold ?? 70,
          warmThreshold: inserted.warm_threshold ?? 40,
          coldThreshold: inserted.cold_threshold ?? 10,
          version: inserted.version ?? 1,
          updatedAt: inserted.updated_at ? new Date(inserted.updated_at).toISOString() : undefined,
        };
      },
      { ttlSeconds: 60 }
    );

    return cached.data;
  }

  /**
   * Alias for getConfig returning effective tenant scoring configuration
   */
  async getEffectiveConfiguration(organizationId: string): Promise<OrganizationScoringConfig> {
    return this.getConfig(organizationId);
  }

  /**
   * Reset configuration to the organization's locked industry template.
   */
  async resetToTemplate(organizationId: string): Promise<OrganizationScoringConfig> {
    if (!organizationId) throw new Error('organizationId is required');

    const orgRes = await db.query(
      `SELECT industry, business_category FROM public.organizations WHERE id = $1 LIMIT 1`,
      [organizationId]
    );
    const rawIndustry = orgRes.rows[0]?.industry || orgRes.rows[0]?.business_category || 'REAL_ESTATE';
    const template = getIndustryTemplate(rawIndustry);

    return await this.saveConfig(organizationId, {
      criteria: template,
      hotThreshold: 70,
      warmThreshold: 40,
      coldThreshold: 10,
    });
  }

  /**
   * Save or update scoring configuration for an organization.
   * Increments version, preserves stable IDs, validates thresholds, and invalidates cache.
   */
  async saveConfig(
    organizationId: string,
    config: {
      criteria: ScoringCriterion[];
      hotThreshold?: number;
      warmThreshold?: number;
      coldThreshold?: number;
    }
  ): Promise<OrganizationScoringConfig> {
    if (!organizationId) throw new Error('organizationId is required');

    let hot = config.hotThreshold !== undefined ? Number(config.hotThreshold) : NaN;
    let warm = config.warmThreshold !== undefined ? Number(config.warmThreshold) : NaN;
    let cold = config.coldThreshold !== undefined ? Number(config.coldThreshold) : NaN;

    if (isNaN(hot) || isNaN(warm) || isNaN(cold)) {
      const existing = await this.getConfig(organizationId);
      if (isNaN(hot)) hot = existing.hotThreshold ?? 70;
      if (isNaN(warm)) warm = existing.warmThreshold ?? 40;
      if (isNaN(cold)) cold = existing.coldThreshold ?? 10;
    }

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

    // Validate and sanitize criteria with stable identifiers
    const sanitizedCriteria = config.criteria.map((c, index) => {
      const stableId = c.id && c.id.trim()
        ? c.id.trim()
        : `crit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const name = c.name && c.name.trim() ? c.name.trim() : `Criterion ${index + 1}`;
      const points = Math.max(-100, Math.min(100, Number(c.points) || 0));

      return {
        id: stableId,
        name,
        description: c.description ? c.description.trim() : '',
        points,
        enabled: Boolean(c.enabled),
        category: (c.category as CriterionCategory) || 'Qualification',
        isNegative: Boolean(c.isNegative || points < 0),
        matchingCondition: c.matchingCondition ? c.matchingCondition.trim() : '',
        applicableDataType: c.applicableDataType || 'string',
        required: Boolean(c.required),
        displayOrder: typeof c.displayOrder === 'number' ? c.displayOrder : index + 1,
        isCustom: Boolean(c.isCustom),
      };
    });

    const res = await db.query(
      `INSERT INTO public.organization_lead_scoring_configs (
         organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, version, updated_at
       ) VALUES ($1, $2::jsonb, $3, $4, $5, 1, NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         criteria = EXCLUDED.criteria,
         hot_threshold = EXCLUDED.hot_threshold,
         warm_threshold = EXCLUDED.warm_threshold,
         cold_threshold = EXCLUDED.cold_threshold,
         version = COALESCE(public.organization_lead_scoring_configs.version, 0) + 1,
         updated_at = NOW()
       RETURNING id, organization_id, criteria, hot_threshold, warm_threshold, cold_threshold, version, updated_at`,
      [organizationId, JSON.stringify(sanitizedCriteria), hot, warm, cold]
    );

    const row = res.rows[0];

    // Invalidate cached scoring configuration
    await cacheService.invalidateTenantCache(organizationId, 'scoring_config');

    return {
      id: row.id,
      organizationId: row.organization_id,
      criteria: row.criteria,
      hotThreshold: row.hot_threshold,
      warmThreshold: row.warm_threshold,
      coldThreshold: row.cold_threshold,
      version: row.version ?? 1,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
    };
  }

  /**
   * Deterministic Scoring Engine.
   * Matches configured criteria against extracted customer facts, transcripts, and sentiment.
   * Always applies exact configured weights. Never invents scores.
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
    const lowerSummary = summary.toLowerCase();
    const criteriaResults: MatchedCriterionResult[] = [];
    const breakdown: Record<string, number> = {};
    let totalScore = 0;

    for (const criterion of config.criteria) {
      if (!criterion.enabled) {
        continue;
      }

      let matched = false;
      let reason = '';

      const cid = criterion.id.toLowerCase();
      const cname = criterion.name.toLowerCase();

      // Check 1: Budget / Fee / Amount / Deal value matching
      if (
        cid.includes('budget') ||
        cid.includes('fee') ||
        cid.includes('amount') ||
        cname.includes('budget') ||
        cname.includes('fee') ||
        cname.includes('amount') ||
        cname.includes('price') ||
        cname.includes('deal value')
      ) {
        matched = Boolean(
          fields.budget ||
          fields.budget_confirmed ||
          fields.budget_inr ||
          fields.fee_readiness ||
          fields.loan_amount ||
          fields.requested_amount ||
          fields.deal_value ||
          fields.signals?.budget_confirmed ||
          fields.signals?.fee_ready ||
          fields.requirements?.budget ||
          bolnaExtraction.budget ||
          bolnaExtraction.budget_inr ||
          /budget|lakh|lac|crore|cr\b|inr\b|rs\.?|rupee|fees?|pricing|cost|tuition|installment|paisa|paise|pese/i.test(lowerTranscript) ||
          /budget|fee|amount|cost|investment|pricing/i.test(lowerSummary)
        );
        reason = matched ? 'Valid budget, fee, or financial amount confirmed' : 'No budget or fee confirmed';
      }
      // Check 2: Decision maker / Primary authority
      else if (
        cid.includes('decision') ||
        cid.includes('authority') ||
        cname.includes('decision') ||
        cname.includes('authority') ||
        cname.includes('decision maker')
      ) {
        matched = Boolean(
          fields.decision_maker === true ||
          fields.signals?.decision_maker === true ||
          fields.decision_making_status === 'PRIMARY' ||
          fields.customer?.is_decision_maker === true ||
          fields.conversation_intelligence?.is_decision_maker === true ||
          bolnaExtraction.decision_maker === true ||
          /sole decision|my decision|main hi|main dekh raha|mera slot|mujhe chahiye|mera|apne liye|soch raha|myself|primary applicant|proprietor|founder|director|student self|parent decision/i.test(lowerTranscript) ||
          qualificationStatus === 'HOT'
        );
        reason = matched ? 'Customer identified as primary decision maker' : 'Decision authority unverified';
      }
      // Check 3: Site visit / Appointment / Demo class / Consultation
      else if (
        cid.includes('visit') ||
        cid.includes('appointment') ||
        cid.includes('demo') ||
        cid.includes('consultation') ||
        cname.includes('visit') ||
        cname.includes('appointment') ||
        cname.includes('demo') ||
        cname.includes('consultation')
      ) {
        matched = Boolean(
          fields.ready_for_site_visit === true ||
          fields.appointment_intent === true ||
          fields.demo_requested === true ||
          fields.consultation_requested === true ||
          fields.signals?.appointment_intent === true ||
          fields.signals?.demo_requested === true ||
          fields.preferred_meeting_time ||
          fields.preferred_meeting_date ||
          fields.appointment_request?.has_request === true ||
          /site visit|appointment|visit|dekhne aana|slot book|milne|office aana|demo class|demo session|live demo|consultation|doctor consultation|meeting/i.test(lowerTranscript) ||
          /visit|appointment|demo|consultation/i.test(lowerSummary)
        );
        reason = matched ? 'Customer consented to appointment/visit/demo' : 'No appointment or demo requested';
      }
      // Check 4: Property / Plot size / Course interest / Loan requirement / Service interest / B2B requirement
      else if (
        cid.includes('plot') ||
        cid.includes('size') ||
        cid.includes('course') ||
        cid.includes('loan_req') ||
        cid.includes('treatment') ||
        cid.includes('business_req') ||
        cname.includes('plot') ||
        cname.includes('size') ||
        cname.includes('course') ||
        cname.includes('treatment') ||
        cname.includes('requirement')
      ) {
        matched = Boolean(
          fields.plot_size ||
          fields.course_interest ||
          fields.treatment_interest ||
          fields.business_requirement ||
          fields.requirements?.plot_size_or_configuration ||
          fields.requirements?.product_or_service ||
          bolnaExtraction.plot_size ||
          bolnaExtraction.course ||
          bolnaExtraction.treatment ||
          /bhk|sqft|villa|plot|course|batch|curriculum|training|loan|treatment|surgery|software|workflow|enterprise/i.test(lowerTranscript) ||
          /requirement|course|treatment|plot|service|fit/i.test(lowerSummary)
        );
        reason = matched ? 'Specific requirement or product/service match verified' : 'Specific requirement unstated';
      }
      // Check 5: Purchase / Enrollment / Implementation timeline
      else if (
        cid.includes('timeline') ||
        cname.includes('timeline') ||
        cname.includes('timing')
      ) {
        matched = Boolean(
          fields.purchase_timeline ||
          fields.enrollment_timeline ||
          fields.procurement_timeline ||
          fields.requirements?.purchase_timeline ||
          /immediate|30 days|within a month|this month|next batch|this week|starting soon|this quarter|soon/i.test(lowerTranscript) ||
          /timeline|immediate|upcoming batch|ready/i.test(lowerSummary)
        );
        reason = matched ? 'Definite timeline established (< 60 days)' : 'Timeline vague or unconfirmed';
      }
      // Check 6: Callback requested
      else if (
        cid.includes('callback') ||
        cname.includes('callback') ||
        cname.includes('follow-up')
      ) {
        matched = Boolean(
          fields.callback_requested === true ||
          fields.follow_up_required === true ||
          fields.conversation_intelligence?.callback_requested === true ||
          /call back|call later|baad mein|busy right now|connect tomorrow|follow up/i.test(lowerTranscript) ||
          /callback|follow up/i.test(lowerSummary)
        );
        reason = matched ? 'Follow-up or callback requested by customer' : 'No callback requested';
      }
      // Check 7: Positive sentiment
      else if (
        (cid.includes('positive') && cid.includes('sentiment')) ||
        (cname.includes('positive') && cname.includes('sentiment')) ||
        cname.includes('positive learning')
      ) {
        matched =
          sentiment.toUpperCase() === 'POSITIVE' ||
          qualificationStatus === 'HOT' ||
          fields.customer_sentiment === 'POSITIVE' ||
          fields.conversation_intelligence?.customer_sentiment === 'POSITIVE';
        reason = matched ? 'Enthusiastic and positive customer sentiment' : 'Sentiment not positive';
      }
      // Check 8: Duration > 120s
      else if (cid.includes('duration') || cname.includes('duration')) {
        matched = durationSeconds >= 120;
        reason = matched ? `Call duration ${durationSeconds}s exceeds 120s threshold` : `Duration was ${durationSeconds}s`;
      }
      // Check 9: Negative sentiment / Objections
      else if (
        cid.includes('negative') ||
        cname.includes('negative') ||
        cname.includes('objection') ||
        cname.includes('hesitation')
      ) {
        matched =
          sentiment.toUpperCase() === 'NEGATIVE' ||
          fields.customer_sentiment === 'NEGATIVE' ||
          fields.conversation_intelligence?.customer_sentiment === 'NEGATIVE' ||
          /too expensive|too costly|fees high|not right now|timing conflict|high interest|too far/i.test(lowerTranscript);
        reason = matched ? 'Customer expressed price/schedule hesitation or objections' : 'No negative signals detected';
      }
      // Check 10: Explicit rejection / Disqualification
      else if (
        cid.includes('rejection') ||
        cname.includes('rejection') ||
        cname.includes('not interested') ||
        cname.includes('dnc')
      ) {
        matched = Boolean(
          qualificationStatus === 'NOT_INTERESTED' ||
          fields.final_call_disposition === 'NOT_INTERESTED' ||
          fields.conversation_intelligence?.detected_intent === 'NOT_INTERESTED' ||
          /not interested|nahi chahiye|wrong number|don't call|mat call karo|unsubscribe|already enrolled elsewhere|don't need/i.test(lowerTranscript) ||
          /not interested|declined|rejected|wrong number/i.test(lowerSummary)
        );
        reason = matched ? 'Customer explicitly declined inquiry or requested DNC' : 'No explicit rejection';
      }
      // Check 11: General / Custom criterion matching via matchingCondition keywords
      else {
        // Direct field matches
        if (fields[criterion.id] !== undefined || fields[criterion.name] !== undefined) {
          const val = fields[criterion.id] ?? fields[criterion.name];
          matched = Boolean(val);
          reason = matched ? `Field '${criterion.name}' matched (${val})` : `Field '${criterion.name}' empty`;
        } else if (fields.custom_criteria_matches?.[criterion.id] || fields.custom_criteria_matches?.[criterion.name]) {
          const matchEntry = fields.custom_criteria_matches[criterion.id] || fields.custom_criteria_matches[criterion.name];
          matched = Boolean(matchEntry?.matched);
          reason = matchEntry?.evidence || (matched ? 'AI extracted evidence match' : 'AI extracted criterion not matched');
        } else if (criterion.matchingCondition && criterion.matchingCondition.trim()) {
          const keywords = criterion.matchingCondition
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter((k) => k.length > 1);

          for (const kw of keywords) {
            if (lowerTranscript.includes(kw) || lowerSummary.includes(kw)) {
              matched = true;
              reason = `Transcript evidence matched condition: "${kw}"`;
              break;
            }
          }
          if (!matched) {
            reason = `Condition not matched: "${criterion.matchingCondition}"`;
          }
        } else {
          matched = false;
          reason = 'Custom condition unverified';
        }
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

    const reasoning = `Score ${totalScore} based on ${criteriaResults.filter((c) => c.matched).length} matched criteria (${criteriaResults.map((c) => `${c.name}: ${c.points}pts`).join(', ')}). Classified as ${leadTemperature}.`;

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
   * Prevents concurrent duplicate runs per organization while allowing repeated runs.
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

    const now = Date.now();
    const existing = this.activeRecalculations.get(organizationId);
    if (existing && (now - existing.timestamp) < 5000) {
      console.log(`[LeadScoringService] Recalculation already active for organization ${organizationId}. Coalescing...`);
      return existing.promise;
    }

    const runPromise = (async () => {
      const config = await this.getConfig(organizationId);

      // Fetch leads with their substantive call data and AI analyses for this organization
      const res = await db.query(
        `SELECT l.id, l.phone_e164, l.status, l.score, l.lead_temperature, l.metadata, l.ai_analysis, l.dynamic_variables,
                cr.transcript_text, cr.duration_seconds, cr.sentiment, cr.extraction_data, cr.qualification_status, cr.summary as call_summary,
                tla.interest as tla_interest, tla.customer as tla_customer, tla.sales as tla_sales, tla.conversation_analysis as tla_conv
         FROM public.leads l
         LEFT JOIN LATERAL (
           SELECT cr2.id, cr2.transcript_text, cr2.duration_seconds, cr2.sentiment, cr2.extraction_data, cr2.qualification_status, cr2.summary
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
        const rawAnalysis = typeof row.ai_analysis === 'object' && row.ai_analysis !== null ? row.ai_analysis : {};
        const rawMeta = typeof row.metadata === 'object' && row.metadata !== null ? row.metadata : {};
        const mergedFields: Record<string, any> = {
          ...(row.dynamic_variables || {}),
          ...rawMeta,
          ...rawAnalysis,
          ...(row.extraction_data || {}),
          ...(row.tla_interest || {}),
          ...(row.tla_customer || {}),
          ...(row.tla_sales || {}),
          budget: rawAnalysis.budget || rawMeta.budget || rawAnalysis.requirements?.budget || rawMeta.requirements?.budget || row.extraction_data?.budget,
          budget_confirmed: rawAnalysis.signals?.budget_confirmed || rawMeta.signals?.budget_confirmed || rawAnalysis.requirements?.budget_confirmed || rawMeta.requirements?.budget_confirmed,
          decision_maker: rawAnalysis.signals?.decision_maker || rawMeta.signals?.decision_maker || rawAnalysis.customer?.is_decision_maker || rawMeta.customer?.is_decision_maker,
          appointment_intent: rawAnalysis.signals?.appointment_intent || rawMeta.signals?.appointment_intent || rawAnalysis.appointment_request?.has_request || rawMeta.appointment_request?.has_request,
          ready_for_site_visit: rawAnalysis.signals?.ready_for_site_visit || rawMeta.signals?.ready_for_site_visit || (rawAnalysis.appointment_request?.appointment_type === 'SITE_VISIT'),
        };

        const evaluation = this.evaluateScore({
          config,
          transcript: row.transcript_text || '',
          summary: row.call_summary || rawAnalysis.summary || '',
          fields: mergedFields,
          bolnaExtraction: row.extraction_data || {},
          sentiment: row.sentiment || rawAnalysis.customer_sentiment || 'NEUTRAL',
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
          scoring_version: config.version || 1,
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

      // Invalidate Redis and in-memory caches for organization leads & dashboard
      await cacheService.invalidateTenantCache(organizationId, 'leads');
      await cacheService.invalidateTenantCache(organizationId, 'dashboard');

      // Insert audit log entry for this recalculation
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
              version: config.version || 1,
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
    })();

    this.activeRecalculations.set(organizationId, { promise: runPromise, timestamp: now });
    try {
      return await runPromise;
    } finally {
      this.activeRecalculations.delete(organizationId);
    }
  }
}

export const leadScoringService = new LeadScoringService();
