import { getDefaultRoomPrice } from '@/src/config/pricing-config/calculator';
import type { PricingConfig } from '@/src/config/pricing-config/types';

export interface ResolveDutyRoomPricingParams {
  sessionKey: string;
  room: string;
  subject: string;
  subjectCode: string;
  examFormat: string;
  globalPricing: PricingConfig;
  examRoomOverrides: Map<string, number>;
  confirmationCustomPrice?: number | null;
}

export interface ResolvedDutyRoomPricing {
  roomPrice: number;
  defaultRoomPrice: number;
  isCustomPrice: boolean;
}

/**
 * Tính kinh phí thực tế của phòng thi trên server theo đúng thứ tự ưu tiên 3 tầng của calculateRoomPrice:
 * 1. ExamRoom.customPrice (theo sessionKey / roomKey)
 * 2. RoomEnvelopeConfirmation.customPrice
 * 3. Giá chuẩn từ GlobalConfig['pricing_config'] (phòng thường vs Tiếng Anh vấn đáp)
 */
export function resolveDutyRoomPricing(
  params: ResolveDutyRoomPricingParams
): ResolvedDutyRoomPricing {
  const {
    sessionKey,
    room,
    subject,
    subjectCode,
    examFormat,
    globalPricing,
    examRoomOverrides,
    confirmationCustomPrice,
  } = params;

  const defaultRoomPrice = getDefaultRoomPrice({
    subject,
    subjectCode,
    room,
    examFormat,
    customConfig: globalPricing,
  });

  const examRoomPrice = examRoomOverrides.get(sessionKey);
  let roomPrice = defaultRoomPrice;

  if (typeof examRoomPrice === 'number' && Number.isFinite(examRoomPrice)) {
    roomPrice = examRoomPrice;
  } else if (
    typeof confirmationCustomPrice === 'number' &&
    Number.isFinite(confirmationCustomPrice)
  ) {
    roomPrice = confirmationCustomPrice;
  }

  return {
    roomPrice,
    defaultRoomPrice,
    isCustomPrice: roomPrice !== defaultRoomPrice,
  };
}
