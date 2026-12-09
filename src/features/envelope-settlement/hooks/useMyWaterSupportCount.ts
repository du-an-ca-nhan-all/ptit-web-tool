'use client';

import { useState, useEffect, useCallback } from 'react';
import { LoginUser } from '../../../types';
import { ENVELOPE_ASSIGNMENTS_CHANGED_EVENT } from '../../../config/envelopeAssignmentConfig';

/**
 * Theo dõi số phòng hỗ trợ nước của user hiện tại trong đợt thi đang chọn
 * (cập nhật real-time khi đổi đợt thi hoặc có thay đổi phân công)
 * để hiển thị/ẩn tab "Hỗ Trợ Nước" trong mục Sinh Viên & Tra Cứu.
 */
export function useMyWaterSupportCount(
  currentUser: LoginUser | null,
  activeBatchCode?: string | null
): number {
  const [count, setCount] = useState(0);

  const fetchCount = useCallback(
    async (signal?: AbortSignal) => {
      if (!currentUser?.username || !activeBatchCode) {
        setCount(0);
        return;
      }

      try {
        const params = new URLSearchParams({
          batchCode: activeBatchCode,
          countOnly: 'true',
        });
        const res = await fetch(
          `/api/envelope-assignments/my-duties?${params.toString()}`,
          {
            cache: 'no-store',
            signal,
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!signal?.aborted && data?.success && typeof data.count === 'number') {
          setCount(data.count);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('[useMyWaterSupportCount] Non-fatal error:', err);
        }
      }
    },
    [currentUser?.username, activeBatchCode]
  );

  useEffect(() => {
    if (!currentUser?.username || !activeBatchCode) {
      setCount(0);
      return;
    }

    let activeController = new AbortController();
    fetchCount(activeController.signal);

    const handleChanged = () => {
      activeController.abort();
      activeController = new AbortController();
      fetchCount(activeController.signal);
    };

    window.addEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    return () => {
      activeController.abort();
      window.removeEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    };
  }, [currentUser?.username, activeBatchCode, fetchCount]);

  return count;
}
