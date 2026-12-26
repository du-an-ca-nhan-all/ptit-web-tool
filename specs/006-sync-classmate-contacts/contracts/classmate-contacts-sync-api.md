# Interface Contracts: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Feature**: `006-sync-classmate-contacts`  
**Date**: 2026-12-25

## 1. External Portal Contract — QLDTTX Course Group Students

### `POST https://qldttx.pttc1.edu.vn/api/sch/w-locdssinhvientheotohoc`

- **Auth**: Bearer token (`Authorization: Bearer <token>`, `Cookie: access_token=<token>`), tự động làm mới 1 lần qua `postQldttxWithAuth` khi gặp HTTP 401/403 hoặc soft JSON `{ result: false, code: 401 | 403 }`.
- **Timeout**: `20_000ms` (kế thừa `httpClient.ts`).
- **Request Body**:
  ```json
  {
    "filter": {
      "id_to_hoc": "-7160060757125947688",
      "id_sinh_hoat": null
    },
    "additional": {
      "paging": { "limit": 9999, "page": 1 },
      "ordering": [{ "name": null, "order_type": 0 }]
    }
  }
  ```
- **Success Response**: HTTP 200 với `parsed.result !== false` và `Array.isArray(parsed?.data?.ds_sinh_vien)`.
- **Error Handling**:
  - Auth error sau khi thử refresh → ném lỗi `QldttxAuthExpiredError` (dừng tài khoản hiện tại, đánh dấu item `FAILED`).
  - Lỗi HTTP khác / timeout / `result === false` / sai định dạng → ném lỗi tổ học (chỉ ghi lỗi cho tổ học đó, không đánh dấu đã quét, tiếp tục tổ học khác).

---

## 2. Internal Admin HTTP API Contract — `/api/global-sync`

**Authorization**: Bắt buộc đăng nhập & `authUser.isAdmin === true` (401 nếu chưa đăng nhập, 403 nếu không phải Admin — FR-014).

### 2.1 `GET /api/global-sync`

Mở rộng payload hiện có (tương thích ngược 100%):
```json
{
  "batches": [
    {
      "id": "uuid",
      "jobType": "SYNC_CLASSMATE_CONTACTS",
      "title": "...",
      "forceRescan": false,
      "status": "COMPLETED",
      "totalItems": 25,
      "successCount": 24,
      "failedCount": 1
    }
  ],
  "activeBatch": { "...": "..." },
  "queueItems": [ "..." ],
  "stats": { "QUEUED": 0, "RUNNING": 0, "SUCCESS": 24, "FAILED": 1, "CANCELLED": 0, "SKIPPED": 0 },
  "isWorkerRunning": false,
  "scannedCourseGroupsCount": 142,
  "config": {
    "isEnabled": true,
    "classmateContactsJob": {
      "isEnabled": true,
      "scheduleTime": "02:00",
      "intervalDays": 10,
      "lastSyncDate": "2026-12-25",
      "lastSyncAt": "2026-12-25T11:30:00.000Z",
      "lastStatus": "SUCCESS"
    }
  }
}
```

### 2.2 `POST /api/global-sync` (`action: "ENQUEUE"`)

- **Request Body**:
  ```json
  {
    "action": "ENQUEUE",
    "jobType": "SYNC_CLASSMATE_CONTACTS",
    "forceRescan": false,
    "targetUsernames": ["K25DTCN402"]
  }
  ```
  - `forceRescan`: boolean tùy chọn (mặc định `false`).
  - `targetUsernames`: mảng tùy chọn (dùng khi kiểm thử hoặc chạy tập con).
- **Success Response** (`200`):
  ```json
  {
    "success": true,
    "message": "Đã đưa 25 sinh viên vào Hàng Đợi [Quét SĐT & Email TKB] (Batch ID: ...)",
    "batchId": "uuid",
    "jobType": "SYNC_CLASSMATE_CONTACTS",
    "forceRescan": false,
    "totalItems": 25
  }
  ```
- **Overlap Guard Response** (`200` với `success: false`, FR-012):
  ```json
  {
    "success": false,
    "alreadyRunning": true,
    "batchId": "existing-active-batch-id",
    "totalItems": 0,
    "message": "Đang có một đợt Quét SĐT & Email từ TKB chưa hoàn tất. Vui lòng chờ đợt hiện tại kết thúc hoặc hủy hàng đợi trước khi tạo đợt mới."
  }
  ```

### 2.3 `POST /api/global-sync` (`action: "UPDATE_CONFIG"`)

- **Request Body**:
  ```json
  {
    "action": "UPDATE_CONFIG",
    "config": {
      "isEnabled": true,
      "classmateContactsJob": {
        "isEnabled": true,
        "scheduleTime": "02:00",
        "intervalDays": 10
      }
    }
  }
  ```
- **Validation**: `intervalDays` được chuẩn hóa về số nguyên trong khoảng `[1, 365]` (mặc định `10`); `scheduleTime` chuẩn `HH:mm` (mặc định `'02:00'`).

---

## 3. Server Service Contracts

### 3.1 `fetchCourseGroupStudentsFromQLDTTX`
- File: `src/features/external-portal/server/qldttx-server-service/courseGroupStudents.ts`
- Signature:
  ```ts
  export async function fetchCourseGroupStudentsFromQLDTTX(
    account: QldttxAccountInput,
    idToHoc: string
  ): Promise<{
    students: NormalizedClassmateContact[];
    rawCount: number;
    newToken?: string;
  }>
  ```

### 3.2 `syncClassmateContactsForStudentAccount`
- File: `src/features/external-portal/server/classmateContactsSyncService.ts`
- Signature:
  ```ts
  export async function syncClassmateContactsForStudentAccount(params: {
    batchId: string;
    username: string;
    token?: string | null;
    extUsername?: string;
    extPassword?: string;
    forceRescan?: boolean;
  }): Promise<ClassmateContactsItemResultData>
  ```
- Also exports `clearBatchCourseGroupClaimCache(batchId: string)` để dọn bộ nhớ khi batch hoàn tất.

### 3.3 `isJobDueToRun`
- File: `src/features/external-portal/server/global-sync-queue-server-service/config.ts`
- Signature:
  ```ts
  export interface IsJobDueToRunParams {
    jobConfig: {
      isEnabled: boolean;
      scheduleTime: string;
      intervalDays?: number;
      lastSyncDate?: string | null;
      lastSyncAt?: string | null;
    };
    currentHour: number;
    currentMinute: number;
    currentDateStr: string;
  }
  ```
