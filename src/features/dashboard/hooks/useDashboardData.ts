'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardData } from '../types/dashboard.types';

export function useDashboardData(username?: string, role?: string) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchDashboard = useCallback(async () => {
    if (!username) {
      abortControllerRef.current?.abort();
      setData(null);
      setIsLoading(false);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const url = `/api/dashboard?username=${encodeURIComponent(username)}${
        role ? `&role=${encodeURIComponent(role)}` : ''
      }`;
      const res = await fetch(url, {
        cache: 'no-store',
        signal: controller.signal,
      });
      const json = await res.json();

      if (controller.signal.aborted) return;

      if (res.ok && json.success && json.dashboard) {
        setData(json.dashboard);
      } else {
        setError(json.error || 'Không thể tải dữ liệu bảng điều khiển');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('Failed to fetch dashboard data:', err);
      setError(err.message || 'Lỗi kết nối khi tải bảng điều khiển');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [username, role]);

  useEffect(() => {
    setData(null);
    fetchDashboard();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchDashboard]);

  return {
    data,
    isLoading,
    error,
    refresh: fetchDashboard,
  };
}
