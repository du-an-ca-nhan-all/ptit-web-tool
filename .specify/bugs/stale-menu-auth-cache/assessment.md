# Bug Assessment: Stale Menu, Role & Data Cache on Login, Logout, and Role Switch

- **Slug**: stale-menu-auth-cache
- **Created**: 2026-12-14
- **Source**: pasted text
- **Verdict**: valid
- **Severity**: high

## Report (verbatim or summarized)

> đôi khi login logout hoặc đổi vai trò thì dữ liệu, menu... không cập nhật lại và dùng từ cache. Hãy sửa

## Symptom

When a user logs in (especially after a logout or in a fresh browser session), logs out, switches working roles via `RoleSwitcher`, or impersonates/reverts another account, the sidebar menu, role-gated sections, and displayed data intermittently stay stale or reflect cached state from a previous session/role. Expected behavior is that every auth transition (login, logout, role switch, impersonate, revert-impersonate) immediately resolves the correct active role and menu visibility, discards stale client/Service Worker/HTTP caches, and fetches fresh data scoped to the current user and active role.

## Reproduction

### Scenario A — Login as Admin / Class Monitor after Logout (Stale Menu & Role)
1. Start logged out (or click Logout so `localStorage` is cleared and `/` reloads).
2. On the login screen, sign in with an `admin` or `lop_truong` account.
3. Observe the Sidebar and Dashboard immediately after login (without manually refreshing the page): `activeRole` remains `'sinh_vien'` from the initial mount of `useAuth`, so `AdminNavSection` and `MonitorNavSection` do not appear and Dashboard renders with `role=sinh_vien`.

### Scenario B — Impersonate / Revert Impersonate (Stale Role, Menu & User Data)
1. Log in as an `admin` (with `activeRole === 'admin'`).
2. Use "Đăng Nhập Như..." (`ImpersonateModal`) to impersonate a normal student (`sinh_vien`).
3. Observe the Sidebar, announcements, `monitorClass`, and course-compare data: `activeRole` remains `'admin'` (so admin/monitor menus remain visible for the student), `useAnnouncements` does not re-fetch, `courseCompareData` retains the previous user's data, and `monitorClass` is not cleared when the target user has no class (`lop`).

### Scenario C — Role Switch (`RoleSwitcher`) & Cached API Responses
1. Log in as a multi-role user (`admin` / `lop_truong` / `sinh_vien`) and browse Dashboard / Announcements / Envelope tabs.
2. Switch role in `RoleSwitcher` (e.g., `admin` → `sinh_vien` or back).
3. Observe that:
   - `HomeMainContent` sub-views stay mounted with internal state from the previous role; `useDashboardData` keeps displaying the old `data` while loading and lacks request cancellation (`AbortController`) to prevent out-of-order responses.
   - `useAnnouncements` does not re-fetch on role switch, and `/api/announcements` / `dashboardServerService` still filter announcements using the user's full DB role list rather than the active role.
   - Components reading `localStorage.getItem('currentUser')` directly (e.g., `WaterSupportersSummary`, `useAllMonitorsEnvelopes`, `useSettlementState`, `usePricingConfigModal`) read raw `currentUser` (`isAdmin: true`) instead of the switched `activeRole` / `effectiveUser`.
   - Service Worker (`public/sw.js`) caches every 200 `GET /api/*` response into `api-ptit-edusync-v1.0.1` keyed only by URL (ignoring user/role/cookie) and never purges `API_CACHE_NAME` on login, role switch, or impersonation; protected API responses also omit `Cache-Control: no-store`.

### Scenario D — Role Changed on Server / Stale `localStorage` Role
1. A user previously selected `'admin'` or `'lop_truong'`, persisted under `localStorage['active_role_<username>']`.
2. Their role is later changed in the database and `/api/auth/me` returns updated `user.role`.
3. On reload, `useAuth` initializes `activeRole` directly from `localStorage['active_role_<username>']` without validating it against `userRoles`, keeping the stale role in UI state.

## Suspected Code Paths

- `src/features/auth/hooks/useAuth.ts:110-151` — `activeRole` is initialized once via `useState(() => ...)` from `localStorage` on mount and has **no synchronization** when `currentUser` or `userRoles` changes (login, impersonate, revert-impersonate, `/api/auth/me` refresh, or logout), nor does it validate a stored `active_role_<username>` against `userRoles`.
- `src/app/page.tsx:34-39` — `onLogin` updates `currentUser` and `localStorage`, and only sets `monitorClass` if `!state.monitorClass`; it does not reset `activeRole`, clear prior session state/caches, or validate `activeTab` for the newly logged-in user.
- `src/hooks/use-home-state/useHomeAuthActions.ts:32-147` — `handleSelectRole` does not refresh role-dependent data or reset mounted tab state; `handleImpersonate` / `handleRevertImpersonate` update `currentUser` without recalculating `activeRole`, purging SW/in-memory caches, or clearing `monitorClass` when target `lop` is empty; `handleLogout` leaves React state dirty until reload finishes.
- `src/hooks/useHomeState.ts:25-107` — `useAnnouncements(Boolean(auth.currentUser))` never re-fetches when switching users or roles (`Boolean(currentUser)` stays `true`); `useEffect` on `activeUsername` never clears `examBatches`, `activeBatch`, `records`, `sessions`, `loginUsers`, or `courseCompareData` on logout/user switch; `monitorClass` effect (`lines 36-40`) never overwrites a non-empty previous value.
- `src/hooks/use-home-state/useHomeNavigation.ts:75-147` — No effect redirects away from an unauthorized `activeTab` when `isAdmin` / `canAccessMonitorTools` changes (e.g., logging in on `/admin/*`, impersonating a student, or DB role downgrade); URL sync effect keeps rewriting `window.history.replaceState` even while logged out.
- `src/components/layout/HomeMainContent.tsx:16-80` — Tab views are not keyed by active user/role identity (`${currentUser.username}:${activeRole}`), allowing child components to preserve stale internal state across user/role transitions.
- `src/features/dashboard/hooks/useDashboardData.ts:6-46` — Does not clear previous `data` when `username` or `role` changes and has no `AbortController` / sequence guard against out-of-order responses.
- `public/sw.js:96-128, 166-201` — Caches all 200 `GET /api/*` responses in `API_CACHE_NAME` (excluding only `/api/auth/`, `/api/cron/`, `/api/init-db`) keyed solely by URL without session/role isolation, and caches authenticated HTML navigations in `DYNAMIC_CACHE_NAME` / `PRECACHE_ASSETS`. Caches are not cleared on login, role switch, or impersonation.
- `src/middleware.ts:38-70` & `src/lib/authClient.ts:140-156` — Protected `/api/*` responses lack `Cache-Control: no-store, no-cache, must-revalidate, private` and `Vary: Cookie, Authorization`; the global fetch interceptor in `authClient.ts` does not default internal `/api/*` requests to `cache: 'no-store'`.
- `src/app/api/auth/me/route.ts:50-70` — Uses `authUser.roles || getUserRoles(user.role)` (line 52), which can echo stale JWT `roles` instead of freshly computed DB `getUserRoles(user.role)`, and omits `Cache-Control: no-store`.
- `src/app/api/auth/impersonate/route.ts:121-128` & `src/app/api/auth/revert-impersonate/route.ts:85-92` — Cookie options omit `secure: process.env.NODE_ENV === 'production'` (unlike `login/route.ts:166` and `logout/route.ts:45`), creating attribute mismatch risks in production HTTPS deployments.
- `src/app/api/announcements/route/getHandler.ts:48-67` & `src/features/dashboard/server/dashboardServerService.ts:93-98` — Announcements are filtered against the user's raw DB role(s) rather than accepting/validating the active `role` query parameter.
- `src/config/envelopeAssignmentConfig.ts:27-30` — Module-level `let memoryCache` survives in-app user/role transitions without an explicit reset helper.
- `src/features/envelope-settlement/components/WaterSupportersSummary.tsx:66-73`, `src/features/envelope-settlement/components/all-monitors-envelopes/useAllMonitorsEnvelopes.ts:58-90`, `src/features/envelope-settlement/components/settlement-manager/useSettlementState.ts:57-67`, `src/features/envelope-settlement/components/MyClassWaterSummary.tsx:69-86`, `src/features/envelope-settlement/components/pricing-config-modal/usePricingConfigModal.ts:20-30`, `src/features/classes-monitor/hooks/useClassMonitor.ts:7-20` — Direct `localStorage.getItem('currentUser')` reads bypass reactive `effectiveUser` / `activeRole` props and can retain stale user/role values.

## Root Cause Hypothesis

This bug has **three compounding root causes** across React state, browser/HTTP caching, and Service Worker caching (**confidence: high**):

1. **Unsynchronized `activeRole` & session state in React (`useAuth` / `useHomeState`)**: `activeRole` is computed only once during initial `useState` on mount from `localStorage`. Whenever `currentUser` changes dynamically (login after logout, impersonation, revert-impersonation, or `/api/auth/me` role update), `activeRole` is never recalculated or validated against `userRoles`. Because Sidebar menus (`isAdmin`, `canAccessMonitorTools`), Header (`RoleSwitcher`), and `effectiveUser` all derive from `activeRole`, menus immediately go out of sync with the logged-in/switched user. Simultaneously, parent hooks (`useHomeState`, `useAnnouncements`, `useExternalPortalData`, `useHomeExamRecords`, `useClassMonitor`) and un-keyed child views retain previous-user/previous-role React state and module-level caches (`envelopeAssignmentConfig.memoryCache`).
2. **Unscoped Service Worker API caching (`public/sw.js`)**: `sw.js` caches all `GET /api/*` responses in `API_CACHE_NAME` keyed only by URL, with no user/role separation and no cache invalidation on login, role switch, or impersonation. On any network hiccup/abort or offline fallback, the SW returns cached JSON from a previous user or role.
3. **Missing no-store HTTP cache discipline on authenticated APIs**: Protected `/api/*` endpoints (including `/api/auth/me`, `/api/dashboard`, `/api/announcements`, `/api/exam-batches`, `/api/exam-records`) do not emit `Cache-Control: no-store` headers, and client fetches via `authClient.ts` do not default to `cache: 'no-store'`, allowing browser/proxy HTTP caches to serve stale data across auth/role changes.

## Proposed Remediation

**Preferred**: Address all three layers cohesively so auth transitions, role switches, and data fetches are deterministic and cache-safe:

1. **Deterministic `activeRole` & auth-state synchronization (`useAuth.ts`, `useHomeState.ts`, `useHomeAuthActions.ts`, `useHomeNavigation.ts`, `src/app/page.tsx`)**:
   - Extract a pure helper `resolveActiveRoleForUser(user, storedRole?)` that validates `storedRole` against `getUserRoles(user.role)` and otherwise falls back to the highest privilege role (`admin` → `lop_truong` → `sinh_vien`).
   - Synchronize `activeRole` automatically whenever `currentUser` changes (via effect and/or explicit `applySessionUser(user)` helper used by `onLogin`, `handleImpersonate`, `handleRevertImpersonate`, and `/api/auth/me` hydration). On logout (`currentUser === null`), reset `activeRole` to `'sinh_vien'`.
   - When `activeUsername` becomes `null` or changes (login/impersonate/revert/logout), explicitly reset user-scoped state: `records`, `sessions`, `totalRecords`, `totalPages`, `examBatches`, `activeBatch`, `loginUsers`, `courseCompareData`, `announcements`, `monitorClass` (set to `currentUser?.lop || ''`), and call a new `resetEnvelopeAssignmentsCache()` helper in `src/config/envelopeAssignmentConfig.ts`.
   - Add an authorization guard `useEffect` in `useHomeNavigation` so whenever `currentUser` is present and `activeTab` is no longer permitted for the current `isAdmin` / `canAccessMonitorTools`, it redirects safely (e.g., `'dashboard'` or `'members'`), and skip URL `replaceState` syncing while `!currentUser`.
   - Key `<HomeMainContent key={`${currentUser.username}:${activeRole}`} ... />` (or the main authenticated shell content) so switching user or role cleanly remounts tab subtrees and wipes stale local component state.

2. **Role-aware & race-free client/server data fetching**:
   - Update `useAnnouncements` to accept `{ enabled, username, activeRole }` (or pass `role` query param to `/api/announcements` when valid for the user) so announcements re-fetch on user change and role switch, and update `/api/announcements/route/getHandler.ts` + `dashboardServerService.ts` to filter by validated `effectiveRole` when requested.
   - Update `useDashboardData` to clear stale `data` on `username`/`role` change and guard requests with `AbortController` so out-of-order responses cannot overwrite the latest role/user data.
   - Fix `src/app/api/auth/me/route.ts:52` to always compute `roles = getUserRoles(user.role)` from the fresh DB user record.
   - Replace direct `localStorage.getItem('currentUser')` role/class fallbacks in `WaterSupportersSummary`, `useAllMonitorsEnvelopes`, `useSettlementState`, `MyClassWaterSummary`, and `usePricingConfigModal` so they rely on reactive props (`effectiveUser` / `isAdmin`).
   - Add `secure: process.env.NODE_ENV === 'production'` to `impersonate/route.ts` and `revert-impersonate/route.ts` cookies for parity with `login/route.ts` and `logout/route.ts`.

3. **Eliminate stale Service Worker & HTTP API caching (`public/sw.js`, `src/middleware.ts`, `src/lib/authClient.ts`, `src/lib/browserStorageCleanup.ts`)**:
   - Bump `CACHE_VERSION` in `public/sw.js` (e.g., `ptit-edusync-v1.0.2`) and **stop caching authenticated `/api/*` responses** in `sw.js` (treat `/api/*` as Network-Only, returning the offline 503 JSON on network error instead of serving potentially cross-user/cross-role cached JSON). Also avoid precaching/returning stale authenticated HTML shells when a different user logs in, or purge dynamic caches on auth/role changes via a lightweight `clearRuntimeCaches()` helper (clearing `Cache Storage` without unregistering SW unnecessarily on role switch, while keeping full `clearAllBrowserData()` on logout).
   - In `src/middleware.ts`, attach `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, and `Vary: Cookie, Authorization` to `/api/*` responses (except explicitly public cacheable calendar feeds `/api/calendar/timetable*`).
   - In `src/lib/authClient.ts` (`initAuthInterceptor`), default `cache: 'no-store'` on internal `/api/*` requests when `init?.cache` is not explicitly specified.
   - Add a `pageshow` (`event.persisted`) listener in `useAuth` or `authClient` to revalidate session state when restored from browser bfcache after logout.

**Alternatives**:
- *Full page reload (`window.location.replace('/dashboard')`) on login, impersonate, revert-impersonate, and role switch*: Simpler and guarantees React memory/module caches reset, but still requires fixing `useAuth` `activeRole` validation, `sw.js` API caching, and `Cache-Control: no-store` headers; also introduces noticeable full-page flicker on every role switch compared to keying the React subtree + resetting state cleanly.
- *Keep SW `/api/*` caching keyed per user+role via custom cache names*: Preserves offline API read fallback, but increases complexity and security risk (PII left in Cache Storage across sessions/impersonations). Network-Only for `/api/*` is significantly safer for a multi-role academic portal.

**Files likely to change**:
- `src/features/auth/hooks/useAuth.ts`
- `src/app/page.tsx`
- `src/hooks/useHomeState.ts`
- `src/hooks/use-home-state/useHomeAuthActions.ts`
- `src/hooks/use-home-state/useHomeNavigation.ts`
- `src/hooks/use-home-state/useHomeExamRecords.ts`
- `src/components/layout/HomeMainContent.tsx`
- `src/features/dashboard/hooks/useDashboardData.ts`
- `src/features/dashboard/server/dashboardServerService.ts`
- `src/features/announcements/hooks/useAnnouncements.ts`
- `src/app/api/announcements/route/getHandler.ts`
- `src/app/api/auth/me/route.ts`
- `src/app/api/auth/impersonate/route.ts`
- `src/app/api/auth/revert-impersonate/route.ts`
- `src/lib/authClient.ts`
- `src/lib/browserStorageCleanup.ts`
- `src/config/envelopeAssignmentConfig.ts`
- `src/middleware.ts`
- `public/sw.js`
- `src/features/envelope-settlement/components/WaterSupportersSummary.tsx` (and sibling settlement hooks reading `localStorage.getItem('currentUser')`)

**Tests to add or update**:
- Note: The repository currently has no automated unit/E2E test suite configured in `package.json` (only `npm run lint` / `tsc --noEmit` and `npm run build`).
- Add targeted unit/helper tests (or runnable `tsx` verification scripts) covering:
  - `resolveActiveRoleForUser`: fresh login as admin/monitor/student, impersonating student from admin, reverting to admin, stale `localStorage` role revoked in DB.
  - `useHomeNavigation` / tab permission fallback when switching roles or logging in on an unauthorized URL.
  - Middleware `Cache-Control: no-store` headers on `/api/*` while preserving `/api/calendar/timetable*` caching.
  - Manual/Playwright browser verification across Login → Role Switch → Impersonate → Revert → Logout → Re-login as another role, confirming Sidebar menus, Dashboard, Announcements, Cache Storage, and Network `Cache-Control` headers update immediately with zero stale data.

## Risks & Considerations

- **PWA offline behavior**: Switching `/api/*` in `public/sw.js` from Network-First-with-Cache-Fallback to Network-Only means users will see the offline 503 message for API data when completely offline instead of cached JSON. This trades offline API browsing for strict multi-user/multi-role data correctness and security (preventing cross-account PII leaks).
- **Remounting `HomeMainContent` via `key`**: Keying by `${currentUser.username}:${activeRole}` intentionally resets unsaved form drafts inside the active tab when switching roles or impersonating — desirable for data isolation, though worth noting.
- **Calendar ICS public endpoints**: `/api/calendar/timetable` and `/api/calendar/timetable/[slug]` intentionally set `Cache-Control: public, max-age=1800, ...` for external calendar clients; middleware must not blindly overwrite those routes with `no-store`.
- **Service Worker update rollout**: Existing clients running `ptit-edusync-v1.0.1` will receive the updated `sw.js` once the browser fetches `/sw.js` (already served with `Cache-Control: no-cache, no-store, must-revalidate` in `next.config.mjs`) and activates `v1.0.2` via `self.skipWaiting()` + `self.clients.claim()`.
- **Cookie `secure` flag on non-HTTPS deployments**: Ensure `NODE_ENV=production` deployments are served over HTTPS (already assumed by `login/route.ts:166` and `logout/route.ts:45` and HSTS in `middleware.ts:31-36`); if a production build is ever tested locally over plain HTTP, `secure: true` cookies would not be stored by non-localhost origins.

## Open Questions

- [NEEDS CLARIFICATION: Should offline API caching in `public/sw.js` be completely disabled (Network-Only, recommended for multi-account/role safety) or retained with explicit cache clearing on every auth/role transition?]
- [NEEDS CLARIFICATION: When a user with multiple roles (`admin`, `lop_truong`, `sinh_vien`) logs in freshly after logout, should they always start in their highest-privilege role (`admin` > `lop_truong` > `sinh_vien`), or should any per-user role preference be preserved across logout?]
