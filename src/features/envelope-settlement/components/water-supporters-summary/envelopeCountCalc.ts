import { EnvelopeBreakdownSummary, EnvelopeDenominationBucket } from './types';

export const ENVELOPES_PER_ROOM = 2;

/**
 * Quy đổi kinh phí 1 phòng thi thành cơ cấu phong bì (mỗi phòng 2 phong bì chia đều cho 2 người).
 * - Phòng có kinh phí <= 0 hoặc không hợp lệ -> 0 phong bì.
 * - Phòng kinh phí chẵn (vd 600.000đ) -> 2 phong bì × 300.000đ.
 * - Phòng kinh phí lẻ (tình huống biên) -> 1 phong bì ceil(price/2) + 1 phong bì floor(price/2)
 *   để luôn bảo toàn tổng số phong bì (= 2) và tổng tiền chính xác.
 */
export function computeRoomEnvelopeSplit(roomPrice: number): EnvelopeDenominationBucket[] {
  if (!Number.isFinite(roomPrice) || roomPrice <= 0) {
    return [];
  }

  const roundedPrice = Math.round(roomPrice);
  if (roundedPrice <= 0) {
    return [];
  }

  if (roundedPrice % ENVELOPES_PER_ROOM === 0) {
    const denomination = roundedPrice / ENVELOPES_PER_ROOM;
    return [
      {
        denomination,
        count: ENVELOPES_PER_ROOM,
        totalAmount: roundedPrice,
      },
    ];
  }

  const highDenomination = Math.ceil(roundedPrice / ENVELOPES_PER_ROOM);
  const lowDenomination = Math.floor(roundedPrice / ENVELOPES_PER_ROOM);

  const buckets: EnvelopeDenominationBucket[] = [
    {
      denomination: highDenomination,
      count: 1,
      totalAmount: highDenomination,
    },
  ];

  if (lowDenomination > 0) {
    buckets.push({
      denomination: lowDenomination,
      count: 1,
      totalAmount: lowDenomination,
    });
  }

  return buckets;
}

/**
 * Tổng hợp tổng số phong bì và cơ cấu từng loại mệnh giá từ danh sách phòng.
 * Các loại mệnh giá được gộp cộng dồn và sắp xếp giảm dần theo mệnh giá.
 */
export function computeEnvelopeBreakdownFromRooms(
  rooms: Array<{ roomPrice: number }>
): EnvelopeBreakdownSummary {
  const bucketMap = new Map<number, EnvelopeDenominationBucket>();
  let totalEnvelopes = 0;
  let totalAmount = 0;

  for (const room of rooms) {
    const split = computeRoomEnvelopeSplit(room.roomPrice);
    for (const item of split) {
      totalEnvelopes += item.count;
      totalAmount += item.totalAmount;

      const existing = bucketMap.get(item.denomination);
      if (existing) {
        existing.count += item.count;
        existing.totalAmount += item.totalAmount;
      } else {
        bucketMap.set(item.denomination, {
          denomination: item.denomination,
          count: item.count,
          totalAmount: item.totalAmount,
        });
      }
    }
  }

  const buckets = Array.from(bucketMap.values()).sort(
    (a, b) => b.denomination - a.denomination
  );

  return {
    totalEnvelopes,
    totalAmount,
    buckets,
  };
}

/**
 * Tổng hợp số lượng và loại phong bì từ danh sách người nhận hỗ trợ.
 */
export function computeEnvelopeBreakdownFromSupporters(
  supporters: Array<{ rooms: Array<{ roomPrice: number }> }>
): EnvelopeBreakdownSummary {
  const allRooms: Array<{ roomPrice: number }> = [];
  for (const supporter of supporters) {
    for (const room of supporter.rooms) {
      allRooms.push(room);
    }
  }
  return computeEnvelopeBreakdownFromRooms(allRooms);
}
