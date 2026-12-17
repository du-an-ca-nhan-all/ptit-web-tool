import { getStoredEnvelopeAssignments } from '../envelopeAssignmentConfig';
import { getPricingConfig, getSessionPriceOverrides } from './storage';
import type { PricingConfig } from './types';

export interface GetDefaultRoomPriceParams {
  subject: string;
  subjectCode: string;
  room: string;
  examFormat?: string;
  customConfig?: PricingConfig;
}

const vndCurrencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});

let legacyAssignmentsParsed = false;
let legacyAssignmentsCache: Record<string, { customPrice?: number }> | null = null;

function getLegacyCustomPrice(sessionKey: string): number | null {
  if (typeof window === 'undefined') return null;
  if (!legacyAssignmentsParsed) {
    legacyAssignmentsParsed = true;
    try {
      const rawLegacy = localStorage.getItem('custom_envelope_assignments');
      legacyAssignmentsCache = rawLegacy ? JSON.parse(rawLegacy) : null;
    } catch {
      legacyAssignmentsCache = null;
    }
  }
  const customPrice = legacyAssignmentsCache?.[sessionKey]?.customPrice;
  return typeof customPrice === 'number' ? Number(customPrice) : null;
}

export const getDefaultRoomPrice = ({
  subject,
  room,
  examFormat = '',
  customConfig,
}: GetDefaultRoomPriceParams): number => {
  const config = customConfig || getPricingConfig();
  const subjectLower = (subject || '').toLowerCase();
  const formatLower = (examFormat || '').toLowerCase();
  const roomLower = (room || '').toLowerCase();

  // Kiểm tra nếu là tiếng Anh và thi vấn đáp
  const isEnglish = subjectLower.includes('tiếng anh') || subjectLower.includes('english');
  const isOral =
    subjectLower.includes('vấn đáp') ||
    roomLower.includes('vấn đáp') ||
    formatLower.includes('vấn đáp') ||
    formatLower.includes('vđ') ||
    formatLower === 'vd';

  if (isEnglish && isOral) {
    return config.englishOralRoom;
  }

  return config.commonRoom;
};

export interface CalculateRoomPriceParams {
  subject: string;
  subjectCode: string;
  room: string;
  examFormat?: string;
  sessionKey?: string;
  customConfig?: PricingConfig;
  overrides?: Record<string, number>;
}

export const calculateRoomPrice = ({
  subject,
  subjectCode,
  room,
  examFormat = '',
  sessionKey,
  customConfig,
  overrides,
}: CalculateRoomPriceParams): number => {
  if (!sessionKey) {
    return getDefaultRoomPrice({ subject, subjectCode, room, examFormat, customConfig });
  }

  // 1. Kiểm tra nếu phòng/buổi thi này có mức giá tùy chỉnh riêng (cached in memory)
  const sessionOverrides = overrides || getSessionPriceOverrides();
  if (typeof sessionOverrides[sessionKey] === 'number') {
    return sessionOverrides[sessionKey];
  }

  // 2. Kiểm tra từ envelope assignments confirmation (already cached in memory)
  const assignments = getStoredEnvelopeAssignments();
  const customPrice = assignments?.[sessionKey]?.customPrice;
  if (typeof customPrice === 'number') {
    return Number(customPrice);
  }

  // 3. Fallback cho key legacy cũ (chỉ parse localStorage tối đa 1 lần duy nhất)
  const legacyPrice = getLegacyCustomPrice(sessionKey);
  if (legacyPrice !== null) {
    return legacyPrice;
  }

  return getDefaultRoomPrice({ subject, subjectCode, room, examFormat, customConfig });
};

export const formatCurrency = (amount: number): string => {
  return vndCurrencyFormatter.format(amount);
};
