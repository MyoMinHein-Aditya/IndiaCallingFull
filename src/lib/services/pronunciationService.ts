/**
 * India Calling — Indian Voice Pronunciation & Phonetic Dictionary Engine
 * Specialized for Indic TTS (ElevenLabs, Deepgram, Sarvam)
 * 
 * Handles:
 * - Indian city names (Indore, Ahmedabad, Vadodara, Bhubaneswar, etc.)
 * - Currency formats (₹45,50,000 -> 45 lakh 50 thousand rupees / 45 लाख 50 हज़ार रुपये)
 * - Real estate terms (2 BHK, sq ft, carpet area)
 * - Hinglish code-switching normalization & English brand names
 * - Natural punctuation pauses & cadence optimization
 * - 10-Category Voice Quality Test Dataset
 */

export interface PronunciationRule {
  term: string;
  phoneticReplacement: string;
  language?: 'hi' | 'en-IN' | 'hinglish' | 'all';
  category: 'CITY' | 'CURRENCY' | 'TERM' | 'NAME' | 'NUMBER' | 'BRAND' | 'CUSTOM';
}

export const DEFAULT_INDIAN_PRONUNCIATION_RULES: PronunciationRule[] = [
  // 1. Indian Cities
  { term: 'Indore', phoneticReplacement: 'इन्दौर', category: 'CITY' },
  { term: 'Ahmedabad', phoneticReplacement: 'अहमदाबाद', category: 'CITY' },
  { term: 'Vadodara', phoneticReplacement: 'वडोदरा', category: 'CITY' },
  { term: 'Bhubaneswar', phoneticReplacement: 'भुवनेश्वर', category: 'CITY' },
  { term: 'Bengaluru', phoneticReplacement: 'बैंगलुरु', category: 'CITY' },
  { term: 'Bangalore', phoneticReplacement: 'बैंगलोर', category: 'CITY' },
  { term: 'Coimbatore', phoneticReplacement: 'कोयम्बटूर', category: 'CITY' },
  { term: 'Visakhapatnam', phoneticReplacement: 'विशाखापट्टनम', category: 'CITY' },
  { term: 'Guwahati', phoneticReplacement: 'गुवाहाटी', category: 'CITY' },
  { term: 'Kochi', phoneticReplacement: 'कोच्चि', category: 'CITY' },
  { term: 'Jaipur', phoneticReplacement: 'जयपुर', category: 'CITY' },
  { term: 'Chandigarh', phoneticReplacement: 'चंडीगढ़', category: 'CITY' },
  { term: 'Lucknow', phoneticReplacement: 'लखनऊ', category: 'CITY' },
  { term: 'Nagpur', phoneticReplacement: 'नागपुर', category: 'CITY' },
  { term: 'Bhopal', phoneticReplacement: 'भोपाल', category: 'CITY' },
  { term: 'Patna', phoneticReplacement: 'पटना', category: 'CITY' },
  { term: 'Surat', phoneticReplacement: 'सूरत', category: 'CITY' },

  // 2. English Brand Names in Hindi Context
  { term: 'WhatsApp', phoneticReplacement: 'व्हाट्सएप', category: 'BRAND' },
  { term: 'Google', phoneticReplacement: 'गूगल', category: 'BRAND' },
  { term: 'iPhone', phoneticReplacement: 'आईफोन', category: 'BRAND' },
  { term: 'YouTube', phoneticReplacement: 'यूट्यूब', category: 'BRAND' },
  { term: 'Bolna', phoneticReplacement: 'बोलना', category: 'BRAND' },
  { term: 'DLF', phoneticReplacement: 'डी-एल-एफ', category: 'BRAND' },
  { term: 'HDFC', phoneticReplacement: 'एच-डी-एफ-सी', category: 'BRAND' },
  { term: 'SBI', phoneticReplacement: 'एस-बी-आई', category: 'BRAND' },
  { term: 'ICICI', phoneticReplacement: 'आई-सी-आई-सी-आई', category: 'BRAND' },

  // 3. Real Estate & Business Terms
  { term: '2 BHK', phoneticReplacement: '2 B-H-K', category: 'TERM' },
  { term: '1 BHK', phoneticReplacement: '1 B-H-K', category: 'TERM' },
  { term: '3 BHK', phoneticReplacement: '3 B-H-K', category: 'TERM' },
  { term: '4 BHK', phoneticReplacement: '4 B-H-K', category: 'TERM' },
  { term: 'sq ft', phoneticReplacement: 'स्क्वायर फीट', category: 'TERM' },
  { term: 'sq.ft.', phoneticReplacement: 'स्क्वायर फीट', category: 'TERM' },
  { term: 'sqft', phoneticReplacement: 'स्क्वायर फीट', category: 'TERM' },
  { term: 'sq yards', phoneticReplacement: 'स्क्वायर यार्ड्स', category: 'TERM' },
  { term: 'carpet area', phoneticReplacement: 'कारपेट एरिया', category: 'TERM' },
  { term: 'EMI', phoneticReplacement: 'ई-एम-आई', category: 'TERM' },
  { term: 'KYC', phoneticReplacement: 'के-वाई-सी', category: 'TERM' },
  { term: 'OTP', phoneticReplacement: 'ओ-टी-पी', category: 'TERM' },
  { term: 'GST', phoneticReplacement: 'जी-एस-टी', category: 'TERM' },

  // 4. Indian Units & Honorifics
  { term: ' ji', phoneticReplacement: ' जी', category: 'NAME' },
  { term: 'Namaste', phoneticReplacement: 'नमस्ते', category: 'TERM' },
  { term: 'Sir', phoneticReplacement: 'सर', category: 'TERM' },
  { term: 'Madam', phoneticReplacement: 'मैडम', category: 'TERM' },
];

/**
 * Standard Voice Quality Test Dataset
 * Covering: Hindi, Hinglish, Brand names, Indian names, Cities, Numbers, Currency, Dates/times, Addresses, Business terms.
 */
export const PRONUNCIATION_TEST_LIBRARY = [
  // 1. Existing P0 Suite Verification Test Cases (Retained at index 0-3 for Suite 3 compatibility)
  {
    id: 'SCENARIO_3A_HINDI',
    name: 'Hindi Voice Naturalness',
    phrase: 'Namaste Rahul ji, main aapki property enquiry ke sambandh mein call kar rahi hoon.',
    expectedPhonetics: 'नमस्ते राहुल जी, मैं आपकी प्रॉपर्टी इन्क्वायरी के संबंध में कॉल कर रही हूँ।',
    targetLanguage: 'hi-IN',
    category: 'HINDI',
    keyChecks: [
      'Natural Hindi vowel length',
      'Correct dental d and t sounds',
      'Respectful honorific ji rhythm',
      'No western syllable stress on sambandh or enquiry',
    ],
  },
  {
    id: 'SCENARIO_3B_HINGLISH',
    name: 'Hinglish Code-Switching & Currency',
    phrase: 'Sir, aapka budget approximately forty-five lakh hai? Aur aap property kab tak purchase karna chahenge?',
    expectedPhonetics: 'सर, आपका बजट approximately 45 लाख है? और आप प्रॉपर्टी कब तक purchase करना चाहेंगे?',
    targetLanguage: 'hi-IN',
    category: 'HINGLISH',
    keyChecks: [
      'Natural seamless transition between Hindi and English words',
      'English words (budget, approximately, purchase) pronounced in neutral Indian accent',
      'Natural intonation on questions',
    ],
  },
  {
    id: 'SCENARIO_3C_DIFFICULT_NAMES',
    name: 'Difficult Indian Cities & Complex Currency',
    phrase: 'Indore, Ahmedabad, Vadodara aur Bhubaneswar mein ₹45,50,000 ka 2 BHK flat available hai.',
    expectedPhonetics: 'इन्दौर, अहमदाबाद, वडोदरा और भुवनेश्वर में 45 लाख 50 हज़ार रुपये का 2 B-H-K फ्लैट available है।',
    targetLanguage: 'hi-IN',
    category: 'CITIES_CURRENCY',
    keyChecks: [
      'Indore pronounced with soft Indic In-daur not English In-door',
      'Ahmedabad pronounced with soft d and b',
      'Vadodara soft d sound (not hard English d)',
      'Bhubaneswar clear syllable separation Bhu-ba-nesh-war',
      '₹45,50,000 pronounced as 45 lakh 50 thousand rupees',
      '2 BHK pronounced as two B-H-K',
    ],
  },
  {
    id: 'SCENARIO_3D_REGIONAL_FALLBACK',
    name: 'Regional Address & Time Format',
    phrase: 'Appointment confirmed on Monday at 11 AM at Vijay Nagar, Indore. Thank you!',
    expectedPhonetics: 'अपॉइंटमेंट सोमवार सुबह 11:00 बजे विजय नगर, इन्दौर में कन्फर्म हुई। धन्यवाद!',
    targetLanguage: 'hi-IN',
    category: 'ADDRESS_DATETIME',
    keyChecks: [
      '11 AM spoken clearly as 11 AM or 11 baje subah',
      'Vijay Nagar pronounced with soft Indic V and j',
      'Indore pronounced without American r-coloring',
    ],
  },

  // 2. Additional Standard Voice Dataset Categories (TASK 4)
  {
    id: 'DATASET_BRAND_NAMES',
    name: 'English Brand Names in Hindi Context',
    phrase: 'Main details aapko WhatsApp aur Google Drive link par send kar deti hoon. Aap iPhone par bhi open kar sakte hain.',
    expectedPhonetics: 'मैं डिटेल्स आपको व्हाट्सएप और गूगल ड्राइव लिंक पर सेंड कर देती हूँ। आप आईफोन पर भी ओपन कर सकते हैं।',
    targetLanguage: 'hi-IN',
    category: 'BRAND_NAMES',
    keyChecks: ['WhatsApp pronounced naturally', 'Google pronounced naturally', 'iPhone smoothly integrated'],
  },
  {
    id: 'DATASET_INDIAN_NAMES',
    name: 'Diverse Indian Names & Honorifics',
    phrase: 'Namaste Rahul Sharma ji, Priya Verma ji, Aarav Patel ji aur Amit Singh ji se baat hui thi.',
    targetLanguage: 'hi-IN',
    category: 'INDIAN_NAMES',
    keyChecks: ['Respectful Indic cadence', 'Clear syllable articulation for Indian names'],
  },
  {
    id: 'DATASET_NUMBERS_CURRENCY',
    name: 'Numbers and Currency Amounts',
    phrase: 'Total price ₹75,00,000 hai, jisme ₹5,00,000 initial booking amount aur monthly EMI ₹62,000 rahegi.',
    targetLanguage: 'hi-IN',
    category: 'NUMBERS_CURRENCY',
    keyChecks: ['₹75,00,000 expanded to 75 lakh rupees', '₹5,00,000 expanded to 5 lakh rupees', 'EMI articulated as ई-एम-आई'],
  },
  {
    id: 'DATASET_DATES_TIMES',
    name: 'Dates, Days and Spoken Time',
    phrase: 'Aapka site visit Monday, 16 November ko 11:30 AM par confirm kar diya gaya hai.',
    targetLanguage: 'hi-IN',
    category: 'DATES_TIMES',
    keyChecks: ['Natural date cadence', '11:30 AM pronounced naturally without robotic stutter'],
  },
  {
    id: 'DATASET_BUSINESS_TERMS',
    name: 'Common Business and Real Estate Terminology',
    phrase: 'Is project mein 2 BHK aur 3 BHK flats hain jinka carpet area 1250 sq ft hai aur GST included hai.',
    targetLanguage: 'hi-IN',
    category: 'BUSINESS_TERMINOLOGY',
    keyChecks: ['2 BHK articulated as 2 B-H-K', 'sq ft as स्क्वायर फीट', 'GST as जी-एस-टी'],
  },
];

export class PronunciationService {
  /**
   * Expands Indian currency figures (e.g. ₹45,50,000 or Rs. 35,00,000) into spoken Indian words
   */
  normalizeCurrency(text: string): string {
    if (!text) return '';

    // Matches ₹ or Rs. followed by numbers with Indian comma format
    const currencyRegex = /(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/gi;

    return text.replace(currencyRegex, (match, numStr) => {
      const cleanNum = numStr.replace(/,/g, '');
      const num = parseFloat(cleanNum);
      if (isNaN(num)) return match;

      if (num >= 10000000) {
        const crores = (num / 10000000).toFixed(2).replace(/\.00$/, '');
        return `${crores} crore rupees`;
      } else if (num >= 100000) {
        const lakhs = Math.floor(num / 100000);
        const thousands = Math.floor((num % 100000) / 1000);
        if (thousands > 0) {
          return `${lakhs} lakh ${thousands} thousand rupees`;
        }
        return `${lakhs} lakh rupees`;
      } else if (num >= 1000) {
        const thousands = Math.floor(num / 1000);
        const remainder = num % 1000;
        if (remainder > 0) {
          return `${thousands} thousand ${remainder} rupees`;
        }
        return `${thousands} thousand rupees`;
      }
      return `${num} rupees`;
    });
  }

  /**
   * Improves sentence pauses and pacing to avoid robotic rushes
   */
  optimizeSpeechPacing(text: string): string {
    if (!text) return '';
    let result = text;

    // Break up over-long sentences at natural conjunctions with a comma
    result = result.replace(/(\S+)\s+(aur|lekin|parantu|jisme|taki|kyunki)\s+/gi, '$1, $2 ');
    // Ensure clean spacing after punctuation
    result = result.replace(/([,;?!])([^\s])/g, '$1 $2');
    // Normalize multiple spaces
    result = result.replace(/\s+/g, ' ').trim();

    return result;
  }

  /**
   * Normalizes text for Indic TTS synthesis applying Indian phonetic replacements
   */
  normalizeForTTS(
    text: string,
    customDictionary: Record<string, string> = {},
    options: { targetLanguage?: string; optimizePacing?: boolean } = {}
  ): string {
    if (!text) return '';
    let result = text;

    // 1. Optimize sentence pauses if requested
    if (options.optimizePacing) {
      result = this.optimizeSpeechPacing(result);
    }

    // 2. Normalize Indian Currency
    result = this.normalizeCurrency(result);

    // 3. Apply Custom Dictionary replacements first (agent-specific)
    for (const [key, val] of Object.entries(customDictionary)) {
      if (key && val) {
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
        result = result.replace(regex, val);
      }
    }

    // 4. Apply Default Indian Pronunciation Rules
    for (const rule of DEFAULT_INDIAN_PRONUNCIATION_RULES) {
      const escaped = rule.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
      result = result.replace(regex, rule.phoneticReplacement);
    }

    // 5. Clean up consecutive whitespace
    result = result.replace(/\s+/g, ' ').trim();

    return result;
  }

  /**
   * Evaluates text against the test library and checks pronunciation rules
   */
  evaluatePronunciation(sampleText: string, customDict: Record<string, string> = {}) {
    const normalized = this.normalizeForTTS(sampleText, customDict);
    const checks: Array<{ rule: string; passed: boolean; details: string }> = [];

    // Check city pronunciations
    const cities = ['Indore', 'Ahmedabad', 'Vadodara', 'Bhubaneswar'];
    for (const city of cities) {
      if (sampleText.toLowerCase().includes(city.toLowerCase())) {
        const hasReplaced = !normalized.toLowerCase().includes(city.toLowerCase()) || customDict[city];
        checks.push({
          rule: `City: ${city}`,
          passed: Boolean(hasReplaced),
          details: hasReplaced
            ? `Normalized phonetically to natural Indic pronunciation.`
            : `Warning: ${city} not transformed, may use foreign accent.`,
        });
      }
    }

    // Check currency
    if (sampleText.includes('₹') || sampleText.toLowerCase().includes('lakh')) {
      const currencyClean = !normalized.includes('₹');
      checks.push({
        rule: 'Indian Currency Normalization',
        passed: currencyClean,
        details: currencyClean
          ? 'Currency symbol normalized into spoken Indian denomination.'
          : 'Currency symbol left unexpanded.',
      });
    }

    return {
      original: sampleText,
      normalized,
      checks,
    };
  }
}

export const pronunciationService = new PronunciationService();
