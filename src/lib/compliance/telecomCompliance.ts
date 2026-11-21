/**
 * IndiaCalling.ai — Telecom Regulatory Compliance Engine
 * Enforces statutory TRAI / TCCCPR 2018 calling hours (09:00 - 21:00 IST),
 * Indian phone number normalization, phone masking, holiday restrictions, and financial billing calculations.
 */

import { INDIAN_PUBLIC_HOLIDAYS } from '../services/indianCalendarService';

export interface DispatchScheduleValidation {
  isPermitted: boolean;
  errorCode?: string;
  reason?: string;
  currentIstTime: string;
  nextPermittedWindow?: string;
  category: 'PROMOTIONAL' | 'TRANSACTIONAL' | 'TEST';
}

export class TelecomComplianceEngine {
  /**
   * Evaluates whether the current or specified time falls within statutory IST calling hours (09:00 - 21:00 IST).
   */
  isWithinCallingHours(date = new Date()): {
    isPermitted: boolean;
    currentIstTime: string;
    nextPermittedWindow?: string;
    nextWindowOpensAt?: string;
    reason?: string;
  } {
    // Add 5.5 hours for IST (UTC+05:30)
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffsetMs);

    const hours = istDate.getUTCHours();
    const minutes = istDate.getUTCMinutes();
    const minutesFromMidnight = hours * 60 + minutes;

    // 09:00 IST = 540 min, 21:00 IST = 1260 min
    const isPermitted = minutesFromMidnight >= 540 && minutesFromMidnight <= 1260;
    const timeFormatted = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} IST`;

    if (!isPermitted) {
      const nextWindow = minutesFromMidnight > 1260 
        ? "09:00 IST tomorrow morning" 
        : "09:00 IST today";
      return {
        isPermitted: false,
        currentIstTime: timeFormatted,
        nextPermittedWindow: "09:00 - 21:00 IST",
        nextWindowOpensAt: nextWindow,
        reason: `Outbound calling prohibited outside statutory TRAI hours of 09:00 - 21:00 IST (Current: ${timeFormatted}). Next permitted window opens at ${nextWindow}.`,
      };
    }

    return {
      isPermitted: true,
      currentIstTime: timeFormatted,
      nextPermittedWindow: "09:00 - 21:00 IST",
    };
  }

  /**
   * Centrally managed outbound dispatch policy validation.
   * Strictly server-side enforced in Asia/Kolkata timezone.
   * Ordinary organization users CANNOT alter or bypass statutory rules.
   */
  validateDispatchSchedule(options: {
    date?: Date;
    callCategory?: 'PROMOTIONAL' | 'TRANSACTIONAL' | 'TEST';
    organizationSettings?: any;
    allowDevBypass?: boolean; // Only for internal test mocks when explicit env variable is set
  }): DispatchScheduleValidation {
    const {
      date = new Date(),
      callCategory = 'TEST',
      organizationSettings = {},
      allowDevBypass = false,
    } = options;

    // Environment-level test override check
    if (allowDevBypass && process.env.ALLOW_DEV_TEST_CALLS === 'true') {
      return {
        isPermitted: true,
        currentIstTime: 'DEV_SIMULATED',
        category: callCategory,
      };
    }

    // 1. Mandatory TRAI Hours Check (09:00 - 21:00 IST)
    const hoursCheck = this.isWithinCallingHours(date);
    if (!hoursCheck.isPermitted) {
      return {
        isPermitted: false,
        errorCode: 'TRAI_CALLING_HOURS_RESTRICTION',
        reason: hoursCheck.reason,
        currentIstTime: hoursCheck.currentIstTime,
        nextPermittedWindow: hoursCheck.nextPermittedWindow,
        category: callCategory,
      };
    }

    // 2. Check Indian National Holidays (Applicable to promotional / campaign calling)
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffsetMs);
    const yyyy = istDate.getUTCFullYear();
    const mm = String(istDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(istDate.getUTCDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const holidayName = INDIAN_PUBLIC_HOLIDAYS[dateStr];
    // Mandatory national gazetted non-calling days: Republic Day, Independence Day, Gandhi Jayanti
    const mandatoryGazetted = ['Republic Day', 'Independence Day', 'Mahatma Gandhi Jayanti'];
    if (holidayName && mandatoryGazetted.some(m => holidayName.includes(m)) && callCategory !== 'TRANSACTIONAL') {
      return {
        isPermitted: false,
        errorCode: 'NATIONAL_HOLIDAY_RESTRICTION',
        reason: `Commercial outbound calling is restricted on Indian National Holiday: ${holidayName} (${dateStr}).`,
        currentIstTime: hoursCheck.currentIstTime,
        category: callCategory,
      };
    }

    // 3. Organization non-working days (if Sunday calling is disabled by policy)
    const dayOfWeek = istDate.getUTCDay(); // 0 = Sunday
    if (dayOfWeek === 0 && organizationSettings.sundayAvailable === false && callCategory === 'PROMOTIONAL') {
      return {
        isPermitted: false,
        errorCode: 'SUNDAY_RESTRICTION',
        reason: 'Outbound campaign calls on Sundays are prohibited under current organization policy.',
        currentIstTime: hoursCheck.currentIstTime,
        category: callCategory,
      };
    }

    return {
      isPermitted: true,
      currentIstTime: hoursCheck.currentIstTime,
      nextPermittedWindow: '09:00 - 21:00 IST',
      category: callCategory,
    };
  }

  /**
   * Normalizes an Indian telephone number to strict E.164 format (+91XXXXXXXXXX).
   * Supports standard 10-digit numbers, STD 0-prefixed numbers, and +91/91 prefixed formats.
   * Validates that the 10-digit mobile number starts with an authorized Indian telecom prefix (6-9).
   */
  normalizeIndiaPhone(phone: string): string {
    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      throw new Error("Phone number is required");
    }
    // Extract only digits
    let digits = phone.replace(/\D/g, "");

    // Strip leading trunk zeros (e.g. 09876543210 or 0091...)
    while (digits.startsWith("0")) {
      digits = digits.slice(1);
    }

    // Strip redundant Indian country codes (e.g. 91919876543210 or 919876543210) while length > 10
    while (digits.startsWith("91") && digits.length > 10) {
      digits = digits.slice(2);
    }

    if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
      return `+91${digits}`;
    }

    throw new Error(`Invalid Indian phone number: ${phone}. Must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.`);
  }

  /**
   * Formats a phone number for privacy display (e.g. +91 98XXXXXX21).
   */
  maskPhone(phone: string): string {
    if (!phone) return "+91 98XXXXXX00";
    const cleaned = String(phone).replace(/\s+/g, "");
    if (cleaned.length >= 10) {
      const prefix = cleaned.slice(0, cleaned.length - 8);
      const suffix = cleaned.slice(-2);
      return `${prefix} XXXXXX${suffix}`;
    }
    return phone;
  }

  /**
   * Calculates customer telephony charge according to India Calling business rules:
   * Customer billing rate: ₹5.00 per billable minute.
   * Billing uses CEILING rounding, with a minimum of one billable minute for every eligible attempted call.
   * Formula:
   * billable_minutes = MAX(1, CEIL(billable_duration_seconds / 60))
   * call_charge = billable_minutes × 5.00
   *
   * Integer paise calculation ensures zero floating-point imprecision.
   * - 8 seconds = ₹5.00
   * - 35 seconds = ₹5.00
   * - 60 seconds = ₹5.00
   * - 61 seconds = ₹10.00
   * - 120 seconds = ₹10.00
   * - 180 seconds = ₹15.00
   * - 240 seconds = ₹20.00
   * - 300 seconds = ₹25.00
   * - Ineligible / unattempted / rejected dispatches = ₹0.00
   */
  calculateCustomerCharge(
    durationSeconds: number,
    isEligible = true,
    ratePerMinute = 5.00
  ): {
    durationSeconds: number;
    billableSeconds: number;
    billedMinutes: number;
    customerCharge: number;
    chargePaise: number;
  } {
    const duration = Math.max(0, parseInt(String(durationSeconds), 10) || 0);
    if (!isEligible) {
      return {
        durationSeconds: duration,
        billableSeconds: 0,
        billedMinutes: 0,
        customerCharge: 0.00,
        chargePaise: 0,
      };
    }

    // Commercial per-started-minute rounding (1-minute minimum for eligible attempted calls)
    const billedMinutes = Math.max(1, Math.ceil(duration / 60));
    const ratePaise = Math.round(ratePerMinute * 100);
    const chargePaise = billedMinutes * ratePaise;
    const customerCharge = Number((chargePaise / 100).toFixed(2));

    return {
      durationSeconds: duration,
      billableSeconds: billedMinutes * 60,
      billedMinutes,
      customerCharge,
      chargePaise,
    };
  }
}

export const telecomCompliance = new TelecomComplianceEngine();
