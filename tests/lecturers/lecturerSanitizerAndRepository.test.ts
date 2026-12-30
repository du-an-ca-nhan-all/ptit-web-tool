import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractLecturersFromCourseGroupPayload,
  extractLecturersFromScheduleItems,
  extractLecturersFromStoredJson,
  normalizeVietnameseForSearch,
} from '@/src/features/lecturers/server/lecturerSanitizer';
import {
  persistLecturersBatch,
  type LecturerDbRecord,
  type LecturerRepoDeps,
} from '@/src/features/lecturers/server/lecturerRepository';

test('lecturerSanitizer extracts coded, codeless, multi-lecturer, inline-code, and normalizes +84 phones & subjects', () => {
  const items = [
    {
      ma_gv: ' gv001 ',
      gv: 'TS. Nguyễn Văn An',
      dt_gv: '(+84) 912.345.678',
      ma_mon: 'INT1306',
      ten_mon: 'Cấu trúc dữ liệu',
    },
    {
      // Same lecturer in another subject with junk phone -> must NOT lose valid phone & merges subjects
      ma_gv: 'GV001',
      gv: 'TS. Nguyễn Văn An',
      dt_gv: 'N/A',
      ma_mon: 'INT1313',
      ten_mon: 'Cơ sở dữ liệu',
    },
    {
      // Inline code in gv name
      gv: 'GV002 - ThS. Trần Thị Bình',
      dt_gv: '0987-654-321',
      ma_mon: 'BAS1201',
      ten_mon: 'Đại số',
    },
    {
      // Codeless multi-lecturer string separated by semicolon
      gv: 'Lê Văn Cường; Phạm Thị Dung',
      dt_gv: '0901112222; 0903334444',
      ma_mon: 'INT1336',
      ten_mon: 'Mạng máy tính',
    },
  ];

  const extracted = extractLecturersFromScheduleItems(items);
  assert.equal(extracted.length, 4);

  const gv1 = extracted.find((l) => l.maGV === 'GV001');
  assert.ok(gv1);
  assert.equal(gv1.soDienThoai, '0912345678');
  assert.deepEqual(gv1.subjects, ['INT1306 - Cấu trúc dữ liệu', 'INT1313 - Cơ sở dữ liệu']);

  const gv2 = extracted.find((l) => l.maGV === 'GV002');
  assert.ok(gv2);
  assert.equal(gv2.hoTen, 'ThS. Trần Thị Bình');
  assert.equal(gv2.soDienThoai, '0987654321');

  const cuong = extracted.find((l) => l.hoTen === 'Lê Văn Cường');
  assert.ok(cuong);
  assert.equal(cuong.maGV, null);
  assert.equal(cuong.soDienThoai, '0901112222');

  const dung = extracted.find((l) => l.hoTen === 'Phạm Thị Dung');
  assert.ok(dung);
  assert.equal(dung.soDienThoai, '0903334444');
});

test('lecturerSanitizer extracts lecturer metadata from course-group payload and stored TKB JSON', () => {
  const fromCourseGroup = extractLecturersFromCourseGroupPayload(
    {
      ds_giang_vien: [
        { ma_giang_vien: 'GV099', ten_giang_vien: 'PGS.TS Hoàng Minh', dien_thoai_gv: '0911222333' },
      ],
    },
    { maMon: 'INT1401', tenMon: 'Trí tuệ nhân tạo' }
  );
  assert.equal(fromCourseGroup.length, 1);
  assert.equal(fromCourseGroup[0].maGV, 'GV099');
  assert.deepEqual(fromCourseGroup[0].subjects, ['INT1401 - Trí tuệ nhân tạo']);

  const fromStored = extractLecturersFromStoredJson(
    JSON.stringify({
      rawList: [
        {
          ma_mon: 'INT1306',
          ten_mon: 'CTDL',
          gv: 'Nguyễn Văn Hùng',
          dt_gv: '0918889999',
        },
      ],
    })
  );
  assert.equal(fromStored.length, 1);
  assert.equal(fromStored[0].hoTen, 'Nguyễn Văn Hùng');
  assert.equal(fromStored[0].soDienThoai, '0918889999');
});

test('persistLecturersBatch handles two-tier dedupe, codeless upgrade when code arrives, manual-edit guard, and P2002 race', async () => {
  const store: LecturerDbRecord[] = [];
  let nextId = 1;
  let simulateP2002Once = true;

  const deps: LecturerRepoDeps = {
    findByMaGV: async (maGV) => store.find((r) => r.maGV === maGV) || null,
    findByNormalizedName: async (norm) => store.filter((r) => r.hoTenNormalized === norm),
    createLecturer: async (data) => {
      if (simulateP2002Once && data.maGV === 'GV_RACE') {
        simulateP2002Once = false;
        // Simulate another concurrent worker inserting right before us
        store.push({
          id: nextId++,
          dedupeKey: data.dedupeKey,
          maGV: data.maGV,
          hoTen: data.hoTen,
          hoTenNormalized: data.hoTenNormalized,
          soDienThoai: null,
          subjectsJson: '[]',
          ghiChu: null,
          isManuallyEdited: false,
          lastEditedBy: null,
          lastSyncedAt: data.lastSyncedAt,
          updatedAt: data.lastSyncedAt,
        });
        const err: any = new Error('Unique constraint failed');
        err.code = 'P2002';
        throw err;
      }
      const created: LecturerDbRecord = {
        id: nextId++,
        dedupeKey: data.dedupeKey,
        maGV: data.maGV,
        hoTen: data.hoTen,
        hoTenNormalized: data.hoTenNormalized,
        soDienThoai: data.soDienThoai,
        subjectsJson: data.subjectsJson,
        ghiChu: null,
        isManuallyEdited: false,
        lastEditedBy: null,
        lastSyncedAt: data.lastSyncedAt,
        updatedAt: data.lastSyncedAt,
      };
      store.push(created);
      return created;
    },
    updateLecturer: async (id, data) => {
      const idx = store.findIndex((r) => r.id === id);
      assert.ok(idx >= 0);
      store[idx] = { ...store[idx], ...data, updatedAt: new Date() };
      return store[idx];
    },
  };

  // 1. Insert codeless lecturer first
  const res1 = await persistLecturersBatch(
    [
      {
        maGV: null,
        hoTen: 'Nguyễn Minh Tuấn',
        hoTenNormalized: normalizeVietnameseForSearch('Nguyễn Minh Tuấn'),
        soDienThoai: '0912345678',
        subjects: ['INT1306 - CTDL'],
      },
    ],
    deps
  );
  assert.equal(res1.createdCount, 1);
  assert.equal(store.length, 1);
  assert.equal(store[0].maGV, null);

  // 2. Later Job 7 returns maGV for same lecturer -> upgrades codeless row cleanly without duplicating (Q4)
  const res2 = await persistLecturersBatch(
    [
      {
        maGV: 'GV100',
        hoTen: 'Nguyễn Minh Tuấn',
        hoTenNormalized: normalizeVietnameseForSearch('Nguyễn Minh Tuấn'),
        soDienThoai: '0912345678',
        subjects: ['INT1313 - CSDL'],
      },
    ],
    deps
  );
  assert.equal(res2.createdCount, 0);
  assert.equal(res2.updatedCount, 1);
  assert.equal(store.length, 1);
  assert.equal(store[0].maGV, 'GV100');
  assert.equal(store[0].dedupeKey, 'CODE:GV100');
  assert.deepEqual(JSON.parse(store[0].subjectsJson), ['INT1306 - CTDL', 'INT1313 - CSDL']);

  // 3. Admin manually edits phone & sets isManuallyEdited = true -> Job 7 MUST NOT overwrite phone
  store[0].isManuallyEdited = true;
  store[0].soDienThoai = '0999888777';
  await persistLecturersBatch(
    [
      {
        maGV: 'GV100',
        hoTen: 'Nguyễn Minh Tuấn',
        hoTenNormalized: normalizeVietnameseForSearch('Nguyễn Minh Tuấn'),
        soDienThoai: '0912345678',
        subjects: ['INT1401 - AI'],
      },
    ],
    deps
  );
  assert.equal(store[0].soDienThoai, '0999888777', 'Admin-edited phone must be protected');
  assert.ok(JSON.parse(store[0].subjectsJson).includes('INT1401 - AI'));

  // 4. P2002 race condition recovers cleanly and fills missing phone
  const resRace = await persistLecturersBatch(
    [
      {
        maGV: 'GV_RACE',
        hoTen: 'Trần Văn Đua',
        hoTenNormalized: normalizeVietnameseForSearch('Trần Văn Đua'),
        soDienThoai: '0977666555',
        subjects: ['BAS1101 - Toán'],
      },
    ],
    deps
  );
  assert.equal(resRace.updatedCount, 1);
  const raced = store.find((r) => r.maGV === 'GV_RACE');
  assert.ok(raced);
  assert.equal(raced.soDienThoai, '0977666555');
});
