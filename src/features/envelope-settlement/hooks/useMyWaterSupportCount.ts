'use client';

import { useState, useEffect, useMemo } from 'react';
import { LoginUser } from '../../../types';
import {
  ENVELOPE_ASSIGNMENTS_CHANGED_EVENT,
  EnvelopeAssignmentsMap,
  fetchEnvelopeAssignments,
  getStoredEnvelopeAssignments,
} from '../../../config/envelopeAssignmentConfig';
import { getUserWaterSupportAssignments } from '../utils/waterSupportUtils';

/**
 * Theo dõi số phòng hỗ trợ nước của user hiện tại (cập nhật real-time khi có thay đổi phân công)
 * để hiển thị/ẩn tab "Hỗ Trợ Nước" trong mục Sinh Viên & Tra Cứu.
 */
export function useMyWaterSupportCount(
  currentUser: LoginUser | null,
  loginUsers: LoginUser[] = []
): number {
  const [assignments, setAssignments] = useState<EnvelopeAssignmentsMap>(
    getStoredEnvelopeAssignments
  );

  useEffect(() => {
    if (!currentUser?.username) return;

    let isMounted = true;
    fetchEnvelopeAssignments()
      .then((res) => {
        if (isMounted && res) {
          setAssignments(res);
        }
      })
      .catch((err) => console.warn('[useMyWaterSupportCount] Non-fatal error:', err));

    const handleChanged = (event: Event) => {
      const customEvent = event as CustomEvent<EnvelopeAssignmentsMap>;
      if (customEvent.detail) {
        setAssignments(customEvent.detail);
      } else {
        setAssignments(getStoredEnvelopeAssignments());
      }
    };

    window.addEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    return () => {
      isMounted = false;
      window.removeEventListener(ENVELOPE_ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    };
  }, [currentUser?.username]);

  return useMemo(() => {
    if (!currentUser?.username) return 0;
    return getUserWaterSupportAssignments(
      Object.values(assignments),
      currentUser,
      loginUsers
    ).length;
  }, [assignments, currentUser, loginUsers]);
}
