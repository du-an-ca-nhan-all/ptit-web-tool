import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractLecturersFromCourseGroupPayload,
  extractLecturersFromScheduleItems,
  extractLecturersFromStoredJson,
  isGarbageCodeOnlyHoTen,
  normalizeVietnameseForSearch,
  sanitizeLecturerName,
} from '@/src/features/lecturers/server/lecturerSanitizer';
import {
  cleanupGarbageLecturers,
  persistLecturersBatch,
  type LecturerCleanupCandidate,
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

test('US1: format-first multi-line parser extracts real QLDTTX "<CODE>\\n<NAME>" + dt_gv across all code styles without dropping phone or creating code-as-name rows', () => {
  const realQldttxItems = [
    {
      ma_mon: 'FIA1332',
      ten_mon: 'Kế toán quản trị',
      gv: 'KTC100314\nNguyễn Văn Hậu',
      dt_gv: '0933132286',
    },
    {
      ma_mon: 'INT1313',
      ten_mon: 'Cơ sở dữ liệu',
      gv: 'OANHNT\nNguyễn Thị Oanh',
      dt_gv: '0981368808',
    },
    {
      ma_mon: 'ELE1319',
      ten_mon: 'Lý thuyết thông tin',
      gv: 'GV/N-20311\nTrần Văn Thỉnh',
      dt_gv: '0912345678',
    },
    {
      ma_mon: 'BAS1150',
      ten_mon: 'Triết học',
      gv: 'hungcq\r\nChu Quang Hưng',
      dt_gv: '+84 988.111.222',
    },
    {
      // Single-line full name only + phone
      ma_mon: 'BAS1152',
      ten_mon: 'CNXHKH',
      gv: 'Phạm Thị Khánh',
      dt_gv: '0914361365',
    },
    {
      // Co-teaching 2 pairs (4 lines) + 2 phones
      ma_mon: 'INT1401',
      ten_mon: 'Trí tuệ nhân tạo',
      gv: 'KVT100285\nNguyễn Văn Một\nGV/N-20399\nLê Thị Hai',
      dt_gv: '0901111111\n0902222222',
    },
    {
      // Co-teaching 2 pairs with only 1 ambiguous phone -> must NOT assign phone to either
      ma_mon: 'INT1402',
      ten_mon: 'Học máy',
      gv: 'TG005\nHoàng Văn Ba\nTG006\nĐỗ Thị Bốn',
      dt_gv: '0909999999',
    },
    {
      // Standalone code with no name -> MUST be rejected (0 rows created)
      ma_mon: 'BAS1000',
      ten_mon: 'Môn lỗi',
      gv: 'KVT100999',
      dt_gv: '0911111111',
    },
    {
      // Inline slash code and NFD decomposed Vietnamese name
      ma_mon: 'BAS1201',
      ten_mon: 'Đại số',
      gv: 'GV/N-20212 - Ha\u0300 Thi\u0323 Thanh',
      dt_gv: '0977123456',
    },
  ];

  const extracted = extractLecturersFromScheduleItems(realQldttxItems);
  // Expect exactly 10 real lecturers (1 + 1 + 1 + 1 + 1 + 2 + 2 + 0 + 1), ZERO code-as-name rows
  assert.equal(extracted.length, 10);
  assert.equal(extracted.some((l) => isGarbageCodeOnlyHoTen(l.hoTen)), false);

  const hau = extracted.find((l) => l.maGV === 'KTC100314');
  assert.deepEqual(hau, {
    maGV: 'KTC100314',
    hoTen: 'Nguyễn Văn Hậu',
    hoTenNormalized: 'nguyen van hau',
    soDienThoai: '0933132286',
    subjects: ['FIA1332 - Kế toán quản trị'],
  });

  const oanh = extracted.find((l) => l.maGV === 'OANHNT');
  assert.ok(oanh);
  assert.equal(oanh.hoTen, 'Nguyễn Thị Oanh');
  assert.equal(oanh.soDienThoai, '0981368808');

  const thinh = extracted.find((l) => l.maGV === 'GV/N-20311');
  assert.ok(thinh);
  assert.equal(thinh.hoTen, 'Trần Văn Thỉnh');
  assert.equal(thinh.soDienThoai, '0912345678');

  const hung = extracted.find((l) => l.maGV === 'HUNGCQ');
  assert.ok(hung);
  assert.equal(hung.hoTen, 'Chu Quang Hưng');
  assert.equal(hung.soDienThoai, '0988111222');

  const khanh = extracted.find((l) => l.hoTen === 'Phạm Thị Khánh');
  assert.ok(khanh);
  assert.equal(khanh.maGV, null);
  assert.equal(khanh.soDienThoai, '0914361365');

  const mot = extracted.find((l) => l.maGV === 'KVT100285');
  assert.ok(mot);
  assert.equal(mot.soDienThoai, '0901111111');
  const hai = extracted.find((l) => l.maGV === 'GV/N-20399');
  assert.ok(hai);
  assert.equal(hai.soDienThoai, '0902222222');

  const ba = extracted.find((l) => l.maGV === 'TG005');
  const bon = extracted.find((l) => l.maGV === 'TG006');
  assert.ok(ba && bon);
  assert.equal(ba.soDienThoai, null);
  assert.equal(bon.soDienThoai, null);

  // NFD normalized to NFC
  const thanh = extracted.find((l) => l.maGV === 'GV/N-20212');
  assert.ok(thanh);
  assert.equal(thanh.hoTen, 'Hà Thị Thanh');
  assert.equal(thanh.hoTen, thanh.hoTen.normalize('NFC'));
  assert.equal(thanh.soDienThoai, '0977123456');

  // Standalone single-token names rejected directly
  assert.equal(sanitizeLecturerName('KVT100285'), null);
  assert.equal(sanitizeLecturerName('GV/N-20311'), null);
  assert.equal(sanitizeLecturerName('OANHNT'), null);
});

test('US2: extractLecturersFromStoredJson reads CourseRegistration allCourses, semesters[].courses, colon-less to_hoc.tkb, and merges with weekly TKB', () => {
  const courseRegJson = JSON.stringify({
    data: {
      ds_kqdkmh: [
        {
          to_hoc: {
            ma_mon: 'TEL1393',
            ten_mon: 'Công nghệ phần mềm',
            tkb: 'Thứ 5,tiết 13->15,Ph lopmonhoc17,GV Vũ Thị Thúy Hà,04/03/27 đến 18/03/27',
          },
        },
      ],
    },
    semesters: [
      {
        hoc_ky: 20262,
        courses: [
          {
            ma_mon: 'INT1359',
            ten_mon: 'Toán rời rạc 2',
            gv: 'KTN100203\nNguyễn Kiều Linh',
            dt_gv: '0985059646',
          },
        ],
      },
    ],
    allCourses: [
      {
        ma_mon: 'ELE1319',
        ten_mon: 'Lý thuyết thông tin',
        gv: 'Phạm Văn Sự',
        dt_gv: '0917518528',
      },
    ],
  });

  const weeklyTkbJson = JSON.stringify({
    rawList: [
      {
        ma_mon: 'ELE1319',
        ten_mon: 'Lý thuyết thông tin',
        ma_giang_vien: 'KDT100236',
        ten_giang_vien: 'Phạm Văn Sự',
      },
    ],
  });

  const fromCourseReg = extractLecturersFromStoredJson(courseRegJson);
  const fromWeekly = extractLecturersFromStoredJson(weeklyTkbJson);

  const linh = fromCourseReg.find((l) => l.maGV === 'KTN100203');
  assert.ok(linh);
  assert.equal(linh.hoTen, 'Nguyễn Kiều Linh');
  assert.equal(linh.soDienThoai, '0985059646');

  const ha = fromCourseReg.find((l) => l.hoTen === 'Vũ Thị Thúy Hà');
  assert.ok(ha, 'Colon-less tkb GV segment must be extracted without date suffix');
  assert.deepEqual(ha.subjects, ['TEL1393 - Công nghệ phần mềm']);

  // Merge both stored sources through persistLecturersBatch -> Phạm Văn Sự gets BOTH maGV and soDienThoai
  const merged = extractLecturersFromScheduleItems([
    ...fromWeekly.map((l) => ({ ma_gv: l.maGV, gv: l.hoTen, dt_gv: l.soDienThoai, ten_mon: l.subjects[0] })),
    ...fromCourseReg.map((l) => ({ ma_gv: l.maGV, gv: l.hoTen, dt_gv: l.soDienThoai, ten_mon: l.subjects[0] })),
  ]);
  const su = merged.find((l) => l.hoTen === 'Phạm Văn Sự');
  assert.ok(su);
  assert.equal(su.maGV, 'KDT100236');
  assert.equal(su.soDienThoai, '0917518528');
});

test('US3: cleanupGarbageLecturers deletes only unedited single-token codeless/phoneless rows and protects real & manually edited records', async () => {
  const rows: LecturerCleanupCandidate[] = [
    { id: 1, maGV: null, hoTen: 'KVT100285', soDienThoai: null, isManuallyEdited: false },
    { id: 2, maGV: null, hoTen: 'GV/N-20311', soDienThoai: null, isManuallyEdited: false },
    { id: 3, maGV: null, hoTen: 'OANHNT', soDienThoai: null, isManuallyEdited: false },
    { id: 4, maGV: null, hoTen: 'hungcq', soDienThoai: null, isManuallyEdited: false },
    // Protected: real lecturer name (contains spaces)
    { id: 5, maGV: null, hoTen: 'Phạm Thanh Hiếu', soDienThoai: null, isManuallyEdited: false },
    // Protected: Admin manually edited even if 1 word
    { id: 6, maGV: null, hoTen: 'ADMINCUSTOM', soDienThoai: null, isManuallyEdited: true },
    // Protected: has phone
    { id: 7, maGV: null, hoTen: 'SINGLEPHONE', soDienThoai: '0912345678', isManuallyEdited: false },
    // Protected: has maGV
    { id: 8, maGV: 'KCB100', hoTen: 'SINGLECODE', soDienThoai: null, isManuallyEdited: false },
  ];

  const deletedIds: number[] = [];
  const res = await cleanupGarbageLecturers({
    findCandidates: async () => rows,
    deleteByIds: async (ids) => {
      deletedIds.push(...ids);
      return ids.length;
    },
    countRemaining: async () => rows.length - deletedIds.length,
  });

  assert.deepEqual(deletedIds, [1, 2, 3, 4]);
  assert.equal(res.deletedCount, 4);
  assert.equal(res.remainingCount, 4);
});

test('US1: persistLecturersBatch upgrades codeless NFD lecturer row in-place with maGV, soDienThoai, and NFC hoTen', async () => {
  const nfdName = 'Ha\u0300 Thi\u0323 Thanh';
  const store: LecturerDbRecord[] = [
    {
      id: 99,
      dedupeKey: 'NAME:ha thi thanh',
      maGV: null,
      hoTen: nfdName,
      hoTenNormalized: 'ha thi thanh',
      soDienThoai: null,
      subjectsJson: '["BAS1201 - Đại số"]',
      ghiChu: null,
      isManuallyEdited: false,
      lastEditedBy: null,
      lastSyncedAt: new Date('2026-12-30T00:00:00Z'),
      updatedAt: new Date('2026-12-30T00:00:00Z'),
    },
  ];

  const extracted = extractLecturersFromScheduleItems([
    {
      ma_mon: 'BAS1201',
      ten_mon: 'Đại số',
      gv: `KCB100999\n${nfdName}`,
      dt_gv: '0912345678',
    },
  ]);
  assert.equal(extracted.length, 1);

  const res = await persistLecturersBatch(extracted, {
    findByMaGV: async (maGV) => store.find((r) => r.maGV === maGV) || null,
    findByNormalizedName: async (norm) => store.filter((r) => r.hoTenNormalized === norm),
    createLecturer: async () => {
      throw new Error('Should upgrade existing codeless row instead of creating duplicate');
    },
    updateLecturer: async (id, data) => {
      const idx = store.findIndex((r) => r.id === id);
      assert.ok(idx >= 0);
      store[idx] = { ...store[idx], ...data, updatedAt: new Date() };
      return store[idx];
    },
  });

  assert.equal(res.createdCount, 0);
  assert.equal(res.updatedCount, 1);
  assert.equal(store.length, 1);
  assert.equal(store[0].maGV, 'KCB100999');
  assert.equal(store[0].dedupeKey, 'CODE:KCB100999');
  assert.equal(store[0].soDienThoai, '0912345678');
  assert.equal(store[0].hoTen, 'Hà Thị Thanh');
  assert.equal(store[0].hoTen, store[0].hoTen.normalize('NFC'));
});
