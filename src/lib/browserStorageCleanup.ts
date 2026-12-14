/**
 * Comprehensive client-side browser data cleanup utility.
 * Wipes localStorage, sessionStorage, client cookies, Cache Storage,
 * IndexedDB databases, and Service Worker registrations so the next
 * login session starts completely fresh.
 */

const CLEANUP_TIMEOUT_MS = 2500;
const IDB_DELETE_TIMEOUT_MS = 1500;

function clearWebStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.clear();
  } catch (err) {
    console.warn('[browserStorageCleanup] Failed to clear localStorage:', err);
  }
  try {
    window.sessionStorage.clear();
  } catch (err) {
    console.warn('[browserStorageCleanup] Failed to clear sessionStorage:', err);
  }
}

function clearAllClientCookies(): void {
  if (typeof document === 'undefined' || !document.cookie) return;

  try {
    const rawCookies = document.cookie.split(';');
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';

    const pathSegments = pathname.split('/').filter(Boolean);
    const paths = ['/'];
    let currentPath = '';
    for (const segment of pathSegments) {
      currentPath += `/${segment}`;
      paths.push(currentPath);
    }

    const domains: (string | null)[] = [null];
    if (hostname) {
      domains.push(hostname, `.${hostname}`);
      const parts = hostname.split('.');
      if (parts.length > 2) {
        for (let i = 1; i < parts.length - 1; i++) {
          const parentDomain = parts.slice(i).join('.');
          domains.push(parentDomain, `.${parentDomain}`);
        }
      }
    }

    for (const rawCookie of rawCookies) {
      const eqIdx = rawCookie.indexOf('=');
      const name = (eqIdx > -1 ? rawCookie.slice(0, eqIdx) : rawCookie).trim();
      if (!name) continue;

      for (const path of paths) {
        for (const domain of domains) {
          const domainAttr = domain ? `; domain=${domain}` : '';
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; path=${path}${domainAttr}`;
        }
      }
    }
  } catch (err) {
    console.warn('[browserStorageCleanup] Failed to clear client cookies:', err);
  }
}

async function clearAllCacheStorage(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cacheNames = await window.caches.keys();
    await Promise.allSettled(cacheNames.map((name) => window.caches.delete(name)));
  } catch (err) {
    console.warn('[browserStorageCleanup] Failed to clear Cache Storage:', err);
  }
}

async function clearAllIndexedDB(): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) return;

  const idb = window.indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>;
  };
  if (typeof idb.databases !== 'function') return;

  try {
    const dbs = await idb.databases();
    const dbNames = dbs
      .map((db) => db.name)
      .filter((name): name is string => Boolean(name));

    await Promise.allSettled(
      dbNames.map(
        (name) =>
          new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, IDB_DELETE_TIMEOUT_MS);
            const done = () => {
              clearTimeout(timer);
              resolve();
            };
            try {
              const req = idb.deleteDatabase(name);
              req.onsuccess = done;
              req.onerror = done;
              req.onblocked = done;
            } catch {
              done();
            }
          })
      )
    );
  } catch (err) {
    console.warn('[browserStorageCleanup] Failed to clear IndexedDB:', err);
  }
}

async function clearServiceWorkers(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.allSettled(
      registrations.map(async (reg) => {
        try {
          reg.active?.postMessage({ type: 'CLEAR_ALL_CACHES' });
          reg.waiting?.postMessage({ type: 'CLEAR_ALL_CACHES' });
        } catch {
          // Ignore postMessage failures
        }
        await reg.unregister();
      })
    );
  } catch (err) {
    console.warn('[browserStorageCleanup] Failed to clear Service Workers:', err);
  }
}

/**
 * Clear Cache Storage entries (and instruct active Service Workers to purge caches)
 * without wiping active auth tokens or unregistering the Service Worker.
 * Safe to invoke during login, role switch, and impersonation transitions.
 */
export async function clearRuntimeCaches(): Promise<void> {
  if (typeof window === 'undefined') return;

  const notifyServiceWorkers = async () => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        try {
          reg.active?.postMessage({ type: 'CLEAR_ALL_CACHES' });
          reg.waiting?.postMessage({ type: 'CLEAR_ALL_CACHES' });
        } catch {
          // Ignore postMessage failures
        }
      }
    } catch {
      // Ignore SW lookup failures
    }
  };

  await Promise.race([
    Promise.allSettled([notifyServiceWorkers(), clearAllCacheStorage()]),
    new Promise<void>((resolve) => setTimeout(resolve, CLEANUP_TIMEOUT_MS)),
  ]);
}

/**
 * Synchronously clear localStorage, sessionStorage, and all client-accessible cookies.
 */
export function clearWebStorageAndCookies(): void {
  clearWebStorage();
  clearAllClientCookies();
}

/**
 * Wipe all browser-side data for the current origin safely and bounded in time.
 */
export async function clearAllBrowserData(): Promise<void> {
  if (typeof window === 'undefined') return;

  clearWebStorageAndCookies();

  const asyncCleanup = Promise.allSettled([
    clearServiceWorkers(),
    clearAllCacheStorage(),
    clearAllIndexedDB(),
  ]);

  await Promise.race([
    asyncCleanup,
    new Promise<void>((resolve) => setTimeout(resolve, CLEANUP_TIMEOUT_MS)),
  ]);

  // Final synchronous sweep in case any background listener re-populated storage
  clearWebStorageAndCookies();
}
