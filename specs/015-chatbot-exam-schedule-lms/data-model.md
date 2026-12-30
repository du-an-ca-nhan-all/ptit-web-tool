# Data Model: Mở Rộng Chatbot Tra Cứu Lịch Thi, Thời Khóa Biểu & Tiến Độ LMS

**Feature**: `015-chatbot-exam-schedule-lms`  
**Date**: 2026-12-30  
**Schema Migrations Required**: **None** (100% additive read/reuse over existing PostgreSQL Prisma models).

---

## 1. Existing Persistent Entities Reused

| Prisma Model | Usage in This Feature | Access Mode |
|---|---|---|
| `User` + `Student` | Resolve linked user's `maLop` (for Class Monitor scope) and target student identity/class (`maSV`, `hoTen`, `maLop`). | Read-only |
| `ExternalAccount` | Verify portal linkage status for `QLDTTX_PTTC1` (exam & timetable) and `LMS_PTTC1` / `lms.pttc1.edu.vn` (LMS progress). | Read (Write only via existing portal services on self `forceRefresh`) |
| `StudentQldtExamRecord` | Cached personal exam schedule JSON (`rawData`, `semesterId`, `semesterName`, `totalExams`, `lastPulledAt`). | Read (Upsert via `getStudentQldtExamSchedule` on self `forceRefresh`) |
| `ExamBatch` + `ExamRecord` | Active system exam batch (`isActive: true`, latest `createdAt`) and student exam rows (`maMH`, `tenMH`, `ngayThi`, `gioThi`, `soPhutThi`, `mapThi`, `maHTThi`, `nhomThi`, `toThi`, `isPostponed`, `tenDotThi`). | Read-only |
| `StudentTimetableRecord` | Cached personal timetable JSON (`rawData`, `semesterId`, `semesterName`, `totalSubjects`, `totalEvents`, `lastPulledAt`). | Read (Upsert via `getStudentTimetableCalendar` on self `forceRefresh`) |
| `CourseRegistration` | Fallback timetable data when `StudentTimetableRecord` is absent/empty (mirrors web fallback). | Read-only |
| `ReminderItem` + `ReminderParticipant` | Active reminders (`status: 'ACTIVE'`, not dismissed) returned via `getRemindersForUser(username, { status: 'ACTIVE' })` for Today / This Week views. | Read-only |
| `StudentLmsRecord` | Cached LMS overview JSON (`rawData` containing `stats`, `courses`, `userFullName`, `lastSyncAt`, plus `lastPulledAt`). | Read (Upsert via `getOrFetchStudentLmsOverview` on self `forceRefresh`) |
| `ActivityLog` | Audit log for new chatbot queries, live refreshes, and Admin/Monitor lookups by `maSV`. | Append-only |

---

## 2. Domain View Models (In-Memory TypeScript DTOs)

### 2.1 `ChatbotExamSource` & `NormalizedExamEntry`

```ts
export type ChatbotExamSource = 'QLDTTX' | 'SYSTEM';
export type ChatbotExamView = 'NEAREST' | 'ALL';

export interface NormalizedExamEntry {
  source: ChatbotExamSource;
  maMon: string;
  tenMon: string;
  ngayThi: string;          // DD/MM/YYYY
  dateIso: string;          // YYYY-MM-DD (Vietnam GMT+7 calendar date)
  gioBatDau: string;        // HH:mm (or empty)
  startMinutes: number | null; // 0..1439 parsed from gioBatDau
  soPhut: string;           // e.g. "60 phút"
  hinhThucThi: string;      // e.g. "Trắc nghiệm", "TN"
  phongThi: string;         // maPhong or mapThi
  diaDiem: string;          // diaDiemThi / maCoSo (QLDTTX)
  nhomThi: string;
  toThi: string;
  camThi: string;           // warning flag from QLDTTX if any
  ghiChu: string;
  isPostponed: boolean;
  daysUntil: number;        // computed strictly in GMT+7 relative to todayIso
  isPassedToday: boolean;   // dateIso === todayIso && startMinutes !== null && startMinutes <= nowMinutes
}
```

**Validation & Selection Rules**:
- **Separate Source Resolution (`FR-005`)**:
  - `requestedSource = 'AUTO'` (default): pick `'QLDTTX'` if user has linked QLDTTX account with >=1 exam record; else pick `'SYSTEM'` if user has >=1 record in active `ExamBatch`; else keep `'QLDTTX'` if QLDTTX is linked (showing empty-exams notice), or `'NONE'` if neither exists.
  - `requestedSource = 'QLDTTX' | 'SYSTEM'`: render explicitly requested source (with switch button if alternative source has records).
- **Nearest Exam Selection (`FR-003`, `SC-003`)**:
  1. Filter out `isPostponed === true`.
  2. Keep candidates where `dateIso > todayIso` OR (`dateIso === todayIso` AND `!isPassedToday`).
  3. Sort by `(dateIso ASC, startMinutes ?? 9999 ASC)`.
  4. Take `nearestDate = candidates[0].dateIso`, and return **all** remaining candidates with `dateIso === nearestDate` so multi-session days are never missed.

### 2.2 `ChatbotTimetableView`

```ts
export type ChatbotTimetableView = 'DEFAULT' | 'TODAY' | 'WEEK' | 'NEXT_WEEK' | 'SUBJECTS';
```

- **Week Calculation (GMT+7)**:
  - Monday = day 1, Sunday = day 7 (`getVietnamWeekRange(now, weekOffset)` where `weekOffset = 0` is This Week, `weekOffset = 1` is Next Week).
- **Active Reminders Filtering (`FR-007`)**:
  - Included in `DEFAULT`, `TODAY`, and `WEEK` views only.
  - Filter `ReminderItemDto` where `status === 'ACTIVE'` and `!isCompleted`, converting `eventTime` to GMT+7 `dateIso`:
    - `TODAY`: `reminderDateIso === todayIso`
    - `DEFAULT`: `reminderDateIso >= todayIso && reminderDateIso <= thisWeekEndIso` (up to 5 nearest active reminders)
    - `WEEK`: `reminderDateIso >= thisWeekStartIso && reminderDateIso <= thisWeekEndIso`

### 2.3 `ChatbotLmsFilter`

```ts
export type ChatbotLmsFilter = 'ALL' | 'INCOMPLETE';
```

- **Incomplete Course Rule (`FR-009`)**:
  - Course is incomplete when `!course.isCompleted && (course.progressPercent < 100 || (course.totalActivities > 0 && course.completedActivities < course.totalActivities))`.
  - Sort incomplete courses ascending by `progressPercent` (lowest completion / highest attention first), then descending by remaining activities `(totalActivities - completedActivities)`.

### 2.4 `ChatbotRefreshResource` & Cooldown State

```ts
export type ChatbotRefreshResource =
  | 'GRADES_QLDTTX'
  | 'GRADES_SLINK'
  | 'EXAM_QLDTTX'
  | 'TIMETABLE_QLDTTX'
  | 'LMS';
```

- In-memory cooldown map keyed by `${cleanUsername}:${resource}`, using `config.gradeRefreshCooldownMinutes` (default 5 minutes, configurable by Admin in `chatbot_config`).
- Cooldown is checked **only** after verifying the user has linked the relevant external portal (unlinked users receive link guidance immediately without consuming cooldown).

### 2.5 `ResolvedChatbotUser` Extension

```ts
export interface ResolvedChatbotUser {
  id: number;
  username: string;
  role: string;
  isAdmin: boolean;
  isMonitor: boolean;
  maLop?: string | null; // Added from User.student.maLop for Class Monitor scope
  isActive: boolean;
  linkId: number;
  apiKeyId: number;
}
```
