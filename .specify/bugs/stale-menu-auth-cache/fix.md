# Bug Fix: Stale Menu, Role & Data Cache on Login, Logout, and Role Switch

- **Slug**: stale-menu-auth-cache
- **Fixed**: 2026-12-14
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Synchronized `activeRole` and user-scoped React/in-memory state across all authentication and role transitions (login, logout, role switch, impersonation, revert-impersonation, and `/api/auth/me` hydration), eliminated Service Worker caching for `/api/*` and dynamic HTML navigations, enforced `Cache-Control: no-store` on authenticated API responses and client fetches, and removed stale `localStorage.getItem('currentUser')` fallbacks in settlement components.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `src/features/auth/utils/roleResolution.ts` | added | Pure helpers `extractUserRoles`, `resolveActiveRoleForUser`, and `active_role_<username>` storage accessors validating stored roles against current permissions |
| `src/features/auth/hooks/useAuth.ts` | modified | Syncs `activeRole` whenever `currentUser` changes, adds `applySessionUser(user, { resetRole })`, adds `cache: 'no-store'` on `/api/auth/me`, and adds `pageshow` bfcache recovery listener |
| `src/app/page.tsx` | modified | Uses `state.handleLoginSuccess` on login and keys `<HomeMainContent key={`${state.currentUser.username}:${state.activeRole}`} />` to remount tab subtrees cleanly |
| `src/hooks/useHomeState.ts` | modified | Adds `resetSessionData` & `handleLoginSuccess`, syncs `monitorClass` on user switch, cancels stale `/api/exam-batches` fetches, and passes `{ enabled, username, activeRole }` to `useAnnouncements` |
| `src/hooks/use-home-state/types.ts` | modified | Adds `applySessionUser` and `resetSessionData` to `UseHomeAuthActionsParams` |
| `src/hooks/use-home-state/useHomeAuthActions.ts` | modified | Purges runtime caches & envelope memory cache on role switch, impersonation, revert-impersonation, and logout; applies `applySessionUser(..., { resetRole: true })` and resets `monitorClass` |
| `src/hooks/use-home-state/useHomeNavigation.ts` | modified | Exports `resolveAuthorizedTab`, auto-redirects away from unauthorized tabs when role/permissions change, and skips URL `replaceState` while logged out |
| `src/hooks/use-home-state/useHomeExamRecords.ts` | modified | Adds `AbortController`, `cache: 'no-store'`, and `resetExamRecords` when user logs out or changes |
| `src/features/dashboard/hooks/useDashboardData.ts` | modified | Clears stale `data` on `username`/`role` change and guards fetches with `AbortController` |
| `src/features/dashboard/server/dashboardServerService.ts` | modified | Filters dashboard announcements using validated `effectiveRole` when `requestedRole` is active |
| `src/features/announcements/hooks/useAnnouncements.ts` | modified | Re-fetches and resets announcements when `username` or `activeRole` changes, passing `role` query param, `cache: 'no-store'`, and `AbortController` |
| `src/app/api/announcements/route/getHandler.ts` | modified | Validates optional `role` query param against `getUserRoles(authUser?.role)` before filtering announcements |
| `src/app/api/auth/me/route.ts` | modified | Always computes `roles = getUserRoles(user.role)` from fresh Prisma DB record instead of stale JWT claims |
| `src/app/api/auth/impersonate/route.ts` | modified | Adds `secure: process.env.NODE_ENV === 'production'` to `auth_token` cookie for parity with login/logout |
| `src/app/api/auth/revert-impersonate/route.ts` | modified | Adds `secure: process.env.NODE_ENV === 'production'` to `auth_token` cookie for parity with login/logout |
| `src/lib/apiCacheHeaders.ts` | added | Pure helper `shouldApplyNoStoreHeaders` and `NO_STORE_API_HEADERS` constant sparing public `/api/calendar/timetable*` feeds |
| `src/middleware.ts` | modified | Attaches `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, `Expires: 0`, and `Vary: Cookie, Authorization` to protected `/api/*` responses |
| `src/lib/authClient.ts` | modified | Global fetch interceptor defaults `cache: 'no-store'` on internal `/api/*` requests |
| `src/lib/browserStorageCleanup.ts` | modified | Adds `clearRuntimeCaches()` to purge Cache Storage and notify active Service Workers without wiping active auth tokens |
| `public/sw.js` | modified | Bumps cache version to `ptit-edusync-v1.0.2`, removes `API_CACHE_NAME` (Network-Only for `/api/*`), and stops caching dynamic HTML navigations or `'/'` |
| `src/config/envelopeAssignmentConfig.ts` | modified | Adds `resetEnvelopeAssignmentsCache(clearPersisted?)` to clear module-level `memoryCache` |
| `src/config/pricing-config/storage.ts` | modified | Passes `cache: 'no-store'` when fetching `/api/exam-rooms` |
| `src/features/auth/components/UserProfileScreen.tsx` | modified | Passes `cache: 'no-store'` when refreshing `/api/auth/me` |
| `src/features/classes-monitor/hooks/useClassMonitor.ts` | modified | Passes `cache: 'no-store'` when fetching `/api/class-monitors` |
| `src/features/external-portal/hooks/useExternalPortalData.ts` | modified | Passes `cache: 'no-store'` when fetching `/api/course-compare` |
| `src/features/exam-schedule/hooks/useExamBatches.ts` | modified | Passes `cache: 'no-store'` when fetching `/api/exam-batches` |
| `src/components/layout/home-main-content/renderClassAndMonitorTabs.tsx` | modified | Passes `currentUser={effectiveUser}` to `WaterSupportersSummary` and `SettlementManager` |
| `src/features/envelope-settlement/components/water-supporters-summary/types.ts` | modified | Adds optional `currentUser?: LoginUser | null` prop |
| `src/features/envelope-settlement/components/WaterSupportersSummary.tsx` | modified | Derives `userClass` reactively from `currentUser` / `loginUsers` instead of one-time `localStorage` read |
| `src/features/envelope-settlement/components/settlement-manager/types.ts` | modified | Adds optional `currentUser?: LoginUser | null` prop |
| `src/features/envelope-settlement/components/SettlementManager.tsx` | modified | Threads `currentUser` into `useSettlementState` |
| `src/features/envelope-settlement/components/settlement-manager/useSettlementState.ts` | modified | Derives `effectiveIsAdmin` and default `selectedClass` from reactive `isAdmin` and `currentUser` props instead of `localStorage` |
| `src/features/envelope-settlement/components/MyClassWaterSummary.tsx` | modified | Removes stale `localStorage.getItem('currentUser')` fallback |
| `src/features/envelope-settlement/components/all-monitors-envelopes/useAllMonitorsEnvelopes.ts` | modified | Uses reactive `currentUserProp` and `isAdmin` props instead of raw `localStorage.getItem('currentUser')` |
| `src/features/envelope-settlement/components/pricing-config-modal/usePricingConfigModal.ts` | modified | Derives `effectiveIsAdmin` strictly from `isAdmin` prop instead of raw `localStorage` |
| `scripts/verify-auth-cache-fix.test.ts` | added test | Automated Node test suite verifying role resolution, authorized tab redirects, no-store API headers, cache reset, and `public/sw.js` assertions |

## Diff Highlights (optional)

```ts
// src/features/auth/hooks/useAuth.ts
const applySessionUser = useCallback(
  (user: LoginUser | null, options?: ApplySessionUserOptions) => {
    setCurrentUser(user);
    if (!user) {
      setActiveRole('sinh_vien');
      return;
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
```

```tsx
// src/app/page.tsx
<HomeMainContent
  key={`${state.currentUser.username}:${state.activeRole}`}
  ...
/>
```

```js
// public/sw.js
if (url.pathname.startsWith('/api/')) {
  event.respondWith(
    fetch(request, { cache: 'no-store' }).catch(() => {
      return new Response(JSON.stringify({ error: 'Offline mode active', offline: true }), {
        status: 503,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    })
  );
  return;
}
```

## Tests Added or Updated

- `scripts/verify-auth-cache-fix.test.ts::resolveActiveRoleForUser selects highest privilege role on fresh login` — pins down fresh login role selection for admin, monitor, student, and logged-out states.
- `scripts/verify-auth-cache-fix.test.ts::resolveActiveRoleForUser honors valid stored role and rejects stale/revoked role` — verifies multi-role persistence, DB role downgrade rejection, and impersonation/revert role resets.
- `scripts/verify-auth-cache-fix.test.ts::resolveAuthorizedTab redirects away from unauthorized tabs after role change` — pins down role-downgrade tab fallback rules.
- `scripts/verify-auth-cache-fix.test.ts::shouldApplyNoStoreHeaders enforces no-store on protected APIs and spares calendar feeds` — verifies anti-cache middleware routing and header values.
- `scripts/verify-auth-cache-fix.test.ts::resetEnvelopeAssignmentsCache clears in-memory cache safely` — pins down module-level cache reset.
- `scripts/verify-auth-cache-fix.test.ts::public/sw.js bumps cache version and disables API response caching` — verifies SW cache version bump and removal of `API_CACHE_NAME`.

## Local Verification

- Commands run:
  - `npx tsx --test scripts/verify-auth-cache-fix.test.ts` → **PASS** (6/6 tests passed in 288ms)
  - `npm run lint` (`tsc --noEmit`) → **PASS** (exit code 0, zero TypeScript errors)
  - `npm run build` (`prisma generate && next build --webpack`) → **PASS** (exit code 0, compiled cleanly and built all 56 routes)
- Manual checks: Full browser E2E verification across live Login → Role Switch → Impersonate → Revert → Logout flows is deferred to `/speckit-bug-test`.

## Deviations from Assessment

- Extracted pure helper modules `src/features/auth/utils/roleResolution.ts` and `src/lib/apiCacheHeaders.ts` (rather than inlining them inside `useAuth.ts` and `src/middleware.ts`) so they can be imported and unit-tested directly via `tsx --test` without Next.js Edge/React runtime dependencies.
- Added `cache: 'no-store'` to sibling client fetch hooks (`useClassMonitor.ts`, `useExternalPortalData.ts`, `useExamBatches.ts`, `UserProfileScreen.tsx`, `pricing-config/storage.ts`) and threaded `currentUser` through `renderClassAndMonitorTabs.tsx` and `SettlementManager.tsx` to eliminate the remaining direct `localStorage.getItem('currentUser')` reads identified during implementation.
- Rather than editing `HomeMainContent.tsx` internally, applied the remount `key={`${state.currentUser.username}:${state.activeRole}`}` at its call site in `src/app/page.tsx` so the entire `HomeMainContent` subtree cleanly unmounts/remounts on user or role transitions.
- Proceeded with the Preferred Remediation defaults for the two open questions in `assessment.md`: Network-Only for `/api/*` in `public/sw.js` and highest-privilege default role (`admin` > `lop_truong` > `sinh_vien`) on fresh login/impersonation/revert while honoring valid stored `active_role_<username>` across normal page refreshes.

## Follow-ups

- Run browser verification via `/speckit-bug-test slug=stale-menu-auth-cache` to confirm Login, Logout, Role Switch, Impersonate, Cache Storage, and `Cache-Control` response headers end-to-end against a running dev/prod server.
- Consider migrating `src/middleware.ts` to Next.js 16's `src/proxy.ts` convention in a separate maintenance task (noted as a deprecation warning during `next build`).
