'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { LoginUser } from '../types/auth.types';
import {
  extractUserRoles,
  getStoredActiveRoleForUser,
  persistActiveRoleForUser,
  resolveActiveRoleForUser,
} from '../utils/roleResolution';
import {
  AUTH_EXPIRED_EVENT,
  AUTH_EXPIRED_QUERY_PARAM,
  getStoredToken,
  handleAuthExpired,
  initAuthInterceptor,
  performFullClientLogout,
} from '../../../lib/authClient';

export interface ApplySessionUserOptions {
  /** Ignore any previously stored active_role_<username> and pick the user's default highest role */
  resetRole?: boolean;
}

export function useAuth() {
  const [currentUser, setCurrentUser] = useState<LoginUser | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem('currentUser');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [authError, setAuthError] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get(AUTH_EXPIRED_QUERY_PARAM) === '1') {
        return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.';
      }
    } catch {
      // ignore URL parsing errors
    }
    return null;
  });
  const [isVerifyingAuth, setIsVerifyingAuth] = useState(true);

  const userRoles = useMemo(() => extractUserRoles(currentUser), [currentUser]);

  const [activeRole, setActiveRole] = useState<string>(() => {
    if (typeof window === 'undefined') return 'sinh_vien';
    try {
      const savedUserStr = localStorage.getItem('currentUser');
      const u: LoginUser | null = savedUserStr ? JSON.parse(savedUserStr) : null;
      if (!u?.username) return 'sinh_vien';
      return resolveActiveRoleForUser(u, getStoredActiveRoleForUser(u.username));
    } catch (caughtError) {
      console.warn(`[useAuth] Non-fatal error:`, caughtError);
    }
    return 'sinh_vien';
  });

  const applySessionUser = useCallback(
    (user: LoginUser | null, options?: ApplySessionUserOptions) => {
      setCurrentUser(user);

      if (!user) {
        setActiveRole('sinh_vien');
        return;
      }

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('currentUser', JSON.stringify(user));
        } catch {
          // ignore storage write errors
        }
      }

      const storedRole = options?.resetRole
        ? null
        : getStoredActiveRoleForUser(user.username);
      const resolvedRole = resolveActiveRoleForUser(user, storedRole);
      setActiveRole(resolvedRole);
      persistActiveRoleForUser(user.username, resolvedRole);
    },
    []
  );

  // Keep activeRole synchronized whenever currentUser changes (e.g. login, impersonate, DB role change)
  useEffect(() => {
    if (!currentUser) {
      setActiveRole('sinh_vien');
      return;
    }

    const storedRole = getStoredActiveRoleForUser(currentUser.username);
    const resolvedRole = resolveActiveRoleForUser(currentUser, storedRole);
    setActiveRole((prev) => (prev === resolvedRole ? prev : resolvedRole));
    if (storedRole !== resolvedRole) {
      persistActiveRoleForUser(currentUser.username, resolvedRole);
    }
  }, [currentUser]);

  // Initialize global fetch interceptor on client & clean auth_expired query param
  useEffect(() => {
    initAuthInterceptor();
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.has(AUTH_EXPIRED_QUERY_PARAM)) {
          window.history.replaceState({}, '', '/');
        }
      } catch {
        // ignore
      }
    }
  }, []);

  // Revalidate auth state if page is restored from browser bfcache (Back/Forward Cache)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const token = getStoredToken();
      if (!token) {
        setCurrentUser(null);
        setActiveRole('sinh_vien');
        return;
      }
      window.location.reload();
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  // Listen for auth expiration events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleExpired = (e: Event) => {
      const customEvent = e as CustomEvent<{ message?: string }>;
      setCurrentUser(null);
      setActiveRole('sinh_vien');
      setAuthError(
        customEvent.detail?.message ||
          'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.'
      );
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    };
  }, []);

  // Validate token on initial mount
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      if (currentUser) {
        handleAuthExpired('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.');
        return;
      }
      setIsVerifyingAuth(false);
      return;
    }

    fetch('/api/auth/me', {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (res.status === 401 || !res.ok) {
          handleAuthExpired('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.');
          return;
        }
        const data = await res.json();
        if (data?.user) {
          applySessionUser(data.user);
          setAuthError(null);
        } else {
          handleAuthExpired('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');
        }
      })
      .catch((err) => {
        console.warn('Network issue during auth check:', err);
      })
      .finally(() => {
        setIsVerifyingAuth(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isAdmin = activeRole === 'admin';
  const isMonitor = activeRole === 'lop_truong' || activeRole === 'admin';
  const canAccessMonitorTools = isMonitor || isAdmin;
  const canImpersonate = isAdmin || Boolean(currentUser?.impersonatedBy);

  const effectiveUser = useMemo(() => {
    if (!currentUser) return null;
    return {
      ...currentUser,
      role: activeRole,
      activeRole: activeRole,
      isAdmin: activeRole === 'admin',
      isMonitor: activeRole === 'lop_truong' || activeRole === 'admin',
    };
  }, [currentUser, activeRole]);

  const logout = useCallback(async () => {
    setCurrentUser(null);
    setActiveRole('sinh_vien');
    setAuthError(null);
    await performFullClientLogout({ redirectTo: '/' });
  }, []);

  return {
    currentUser,
    setCurrentUser,
    applySessionUser,
    effectiveUser,
    activeRole,
    setActiveRole,
    userRoles,
    isAdmin,
    isMonitor,
    canAccessMonitorTools,
    canImpersonate,
    logout,
    authError,
    setAuthError,
    isVerifyingAuth,
  };
}

