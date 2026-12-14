import { LoginUser } from '../features/auth/types/auth.types';
import {
  clearAllBrowserData,
  clearWebStorageAndCookies,
} from './browserStorageCleanup';

export const AUTH_EXPIRED_EVENT = 'ptit:auth_expired';
export const AUTH_EXPIRED_QUERY_PARAM = 'auth_expired';

let isHandlingAuthExpiry = false;

/**
 * Get saved auth token from localStorage (client-side only)
 */
export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('auth_token');
  } catch {
    return null;
  }
}

/**
 * Get saved user from localStorage (client-side only)
 */
export function getStoredUser(): LoginUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const userStr = localStorage.getItem('currentUser');
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
}

/**
 * Synchronously clear all client storage and cookies
 */
export function clearStoredAuth(): void {
  if (typeof window === 'undefined') return;
  clearWebStorageAndCookies();
}

/**
 * Revoke server session, wipe all browser data (localStorage, sessionStorage,
 * cookies, Cache Storage, IndexedDB, Service Workers), and hard-replace to a clean URL.
 */
export async function performFullClientLogout(options?: {
  redirectTo?: string;
}): Promise<void> {
  if (typeof window === 'undefined') return;

  const token = getStoredToken();

  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch (caughtError) {
    console.warn(`[authClient] Non-fatal logout API error:`, caughtError);
  }

  await clearAllBrowserData();
  window.location.replace(options?.redirectTo || '/');
}

/**
 * Trigger auth expiration: immediately wipe synchronous storage, notify UI,
 * revoke server cookies + wipe all browser caches/IndexedDB/SW, and reload fresh.
 */
export function handleAuthExpired(
  message: string = 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.'
): void {
  if (typeof window === 'undefined') return;
  if (isHandlingAuthExpiry) return;
  isHandlingAuthExpiry = true;

  const token = getStoredToken();

  clearWebStorageAndCookies();
  window.dispatchEvent(
    new CustomEvent(AUTH_EXPIRED_EVENT, {
      detail: { message },
    })
  );

  void (async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch (caughtError) {
      console.warn(`[authClient] Non-fatal logout API error on expiry:`, caughtError);
    }

    await clearAllBrowserData();
    window.location.replace(`/?${AUTH_EXPIRED_QUERY_PARAM}=1`);
  })();
}

/**
 * Initializes a global fetch interceptor in the browser to:
 * 1. Automatically attach `Authorization: Bearer <token>` to internal `/api/*` requests
 * 2. Detect 401 Unauthorized responses for active sessions and wipe all browser data cleanly
 */
export function initAuthInterceptor(): void {
  if (typeof window === 'undefined') return;
  if ((window as any).__ptit_auth_interceptor_installed) return;
  (window as any).__ptit_auth_interceptor_installed = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
        ? input.toString()
        : input instanceof Request
        ? input.url
        : String(input);

    const isInternalApi = rawUrl.startsWith('/api/') || rawUrl.includes('/api/');
    const isAuthBypassEndpoint =
      rawUrl.includes('/api/auth/login') ||
      rawUrl.includes('/api/auth/register') ||
      rawUrl.includes('/api/auth/forgot-password') ||
      rawUrl.includes('/api/auth/logout');

    const storedTokenBeforeRequest = getStoredToken();
    const hadActiveSession = Boolean(storedTokenBeforeRequest || getStoredUser());

    let modifiedInit = init;

    if (isInternalApi) {
      const nextInit: RequestInit = { ...init };
      if (!nextInit.cache) {
        nextInit.cache = 'no-store';
      }

      if (!isAuthBypassEndpoint && storedTokenBeforeRequest) {
        const headers = new Headers(
          init?.headers || (input instanceof Request ? input.headers : undefined)
        );
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${storedTokenBeforeRequest}`);
          nextInit.headers = headers;
        }
      }

      modifiedInit = nextInit;
    }

    const response = await originalFetch(input, modifiedInit);

    // If any protected API responds with 401 Unauthorized while a session was active,
    // wipe all browser data and force a clean reload to login.
    if (response.status === 401 && isInternalApi && !isAuthBypassEndpoint && hadActiveSession) {
      handleAuthExpired('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.');
    }

    return response;
  };
}
