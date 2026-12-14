'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { AnnouncementItem } from '../types/announcement.types';

export interface UseAnnouncementsOptions {
  enabled?: boolean;
  username?: string | null;
  activeRole?: string | null;
}

export function useAnnouncements(
  enabledOrOptions: boolean | UseAnnouncementsOptions = true
) {
  const options: UseAnnouncementsOptions =
    typeof enabledOrOptions === 'boolean'
      ? { enabled: enabledOrOptions }
      : enabledOrOptions;

  const enabled = options.enabled ?? true;
  const username = options.username ?? null;
  const activeRole = options.activeRole ?? null;

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [isLoadingAnnouncements, setIsLoadingAnnouncements] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchActiveAnnouncements = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setIsLoadingAnnouncements(true);
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const params = new URLSearchParams();
      if (activeRole) params.set('role', activeRole);
      const qs = params.toString();
      const url = qs ? `/api/announcements?${qs}` : '/api/announcements';

      const res = await fetch(url, {
        headers,
        cache: 'no-store',
        signal: controller.signal,
      });
      const data = await res.json();
      if (!controller.signal.aborted && res.ok && data.success) {
        setAnnouncements(data.announcements || []);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Error fetching active announcements:', err);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingAnnouncements(false);
      }
    }
  }, [activeRole]);

  useEffect(() => {
    if (!enabled) {
      abortControllerRef.current?.abort();
      setAnnouncements([]);
      return;
    }
    setAnnouncements([]);
    fetchActiveAnnouncements();

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [enabled, username, activeRole, fetchActiveAnnouncements]);

  return {
    announcements,
    setAnnouncements,
    isLoadingAnnouncements,
    fetchActiveAnnouncements,
  };
}
