import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractUserRoles,
  resolveActiveRoleForUser,
} from '../src/features/auth/utils/roleResolution';
import { resolveAuthorizedTab } from '../src/hooks/use-home-state/useHomeNavigation';
import {
  NO_STORE_API_HEADERS,
  shouldApplyNoStoreHeaders,
} from '../src/lib/apiCacheHeaders';
import {
  getStoredEnvelopeAssignments,
  resetEnvelopeAssignmentsCache,
} from '../src/config/envelopeAssignmentConfig';

test('resolveActiveRoleForUser selects highest privilege role on fresh login', () => {
  assert.equal(
    resolveActiveRoleForUser({ username: 'ADMIN01', role: 'admin', isAdmin: true }),
    'admin'
  );
  assert.equal(
    resolveActiveRoleForUser({ username: 'LT01', role: 'lop_truong', isMonitor: true }),
    'lop_truong'
  );
  assert.equal(
    resolveActiveRoleForUser({ username: 'SV01', role: 'sinh_vien' }),
    'sinh_vien'
  );
  assert.equal(resolveActiveRoleForUser(null), 'sinh_vien');
});

test('resolveActiveRoleForUser honors valid stored role and rejects stale/revoked role', () => {
  const multiRoleAdmin = {
    username: 'ADMIN01',
    role: 'admin,lop_truong',
    isAdmin: true,
    isMonitor: true,
  };
  assert.deepEqual(extractUserRoles(multiRoleAdmin), ['admin', 'lop_truong', 'sinh_vien']);
  assert.equal(resolveActiveRoleForUser(multiRoleAdmin, 'sinh_vien'), 'sinh_vien');
  assert.equal(resolveActiveRoleForUser(multiRoleAdmin, 'lop_truong'), 'lop_truong');

  // Revoked admin role in DB -> stale stored 'admin' must be rejected
  const downgradedStudent = {
    username: 'SV02',
    role: 'sinh_vien',
    isAdmin: false,
    isMonitor: false,
  };
  assert.equal(resolveActiveRoleForUser(downgradedStudent, 'admin'), 'sinh_vien');
  assert.equal(resolveActiveRoleForUser(downgradedStudent, 'lop_truong'), 'sinh_vien');

  // Impersonating student then reverting to admin
  assert.equal(resolveActiveRoleForUser(downgradedStudent, null), 'sinh_vien');
  assert.equal(resolveActiveRoleForUser(multiRoleAdmin, null), 'admin');
});

test('resolveAuthorizedTab redirects away from unauthorized tabs after role change', () => {
  assert.equal(resolveAuthorizedTab('batches', true, true), 'batches');
  assert.equal(resolveAuthorizedTab('batches', false, true), 'members');
  assert.equal(resolveAuthorizedTab('batches', false, false), 'dashboard');
  assert.equal(resolveAuthorizedTab('members', false, false), 'dashboard');
  assert.equal(resolveAuthorizedTab('members', false, true), 'members');
  assert.equal(resolveAuthorizedTab('dashboard', false, false), 'dashboard');
  assert.equal(resolveAuthorizedTab('personal_schedule', false, false), 'personal_schedule');
});

test('shouldApplyNoStoreHeaders enforces no-store on protected APIs and spares calendar feeds', () => {
  assert.equal(shouldApplyNoStoreHeaders('/api/auth/me'), true);
  assert.equal(shouldApplyNoStoreHeaders('/api/dashboard'), true);
  assert.equal(shouldApplyNoStoreHeaders('/api/announcements'), true);
  assert.equal(shouldApplyNoStoreHeaders('/api/exam-batches'), true);
  assert.equal(shouldApplyNoStoreHeaders('/api/exam-records'), true);

  assert.equal(shouldApplyNoStoreHeaders('/api/calendar/timetable'), false);
  assert.equal(shouldApplyNoStoreHeaders('/api/calendar/timetable/test-slug'), false);
  assert.equal(shouldApplyNoStoreHeaders('/dashboard'), false);
  assert.equal(shouldApplyNoStoreHeaders('/_next/static/app.js'), false);

  assert.match(NO_STORE_API_HEADERS['Cache-Control'], /no-store/);
  assert.match(NO_STORE_API_HEADERS['Cache-Control'], /private/);
  assert.match(NO_STORE_API_HEADERS.Vary, /Cookie/);
  assert.match(NO_STORE_API_HEADERS.Vary, /Authorization/);
});

test('resetEnvelopeAssignmentsCache clears in-memory cache safely', () => {
  resetEnvelopeAssignmentsCache(true);
  assert.deepEqual(getStoredEnvelopeAssignments(), {});
});

test('public/sw.js bumps cache version and disables API response caching', () => {
  const swPath = path.resolve(process.cwd(), 'public/sw.js');
  const swSource = fs.readFileSync(swPath, 'utf8');

  assert.match(swSource, /ptit-edusync-v1\.0\.2/);
  assert.doesNotMatch(swSource, /API_CACHE_NAME/);
  assert.match(swSource, /fetch\(request,\s*\{\s*cache:\s*'no-store'\s*\}\)/);
});
