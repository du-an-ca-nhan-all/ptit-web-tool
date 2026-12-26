import { z } from 'zod';

const cleanOptionalText = (val: unknown): string | null | undefined => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined' || lower === 'n/a') return null;
  return trimmed;
};

const optionalCleanStringSchema = z.preprocess(cleanOptionalText, z.string().max(255).nullable().optional());
const optionalLongNoteSchema = z.preprocess(cleanOptionalText, z.string().max(1000).nullable().optional());

const optionalPhoneSchema = z.preprocess(
  cleanOptionalText,
  z
    .string()
    .refine(
      (v) => {
        const digits = v.replace(/\D/g, '');
        return digits.length >= 8 && digits.length <= 15;
      },
      { message: 'Số điện thoại phải chứa từ 8 đến 15 chữ số' }
    )
    .nullable()
    .optional()
);

const optionalEmailSchema = z.preprocess(
  cleanOptionalText,
  z
    .string()
    .email('Địa chỉ email không đúng định dạng')
    .max(255)
    .nullable()
    .optional()
);

export const STUDENT_STATUS_ENUM = z.enum(['DANG_HOC', 'BAO_LUU', 'NGHI_HOC', 'CHUYEN_LOP']);
export const ROLE_TOKEN_ENUM = z.enum(['sinh_vien', 'lop_truong', 'admin']);
export const SYNC_TARGET_ENUM = z.enum([
  'PROFILE',
  'TIMETABLE',
  'GRADES_QLDT',
  'GRADES_SLINK',
  'LMS',
]);

export const createAdminStudentSchema = z.object({
  maSV: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9._-]{3,30}$/.test(v), {
      message: 'Mã sinh viên phải gồm 3–30 ký tự chữ, số hoặc . _ -',
    }),
  hoLot: optionalCleanStringSchema,
  ten: optionalCleanStringSchema,
  hoTen: optionalCleanStringSchema,
  gioiTinh: optionalCleanStringSchema,
  ngaySinh: optionalCleanStringSchema,
  noiSinh: optionalCleanStringSchema,
  quocTich: optionalCleanStringSchema,
  soCMND: optionalCleanStringSchema,
  maLop: optionalCleanStringSchema,
  trangThai: STUDENT_STATUS_ENUM.optional().default('DANG_HOC'),
  soDienThoai: optionalPhoneSchema,
  email1: optionalEmailSchema,
  email2: optionalEmailSchema,
  ghiChu: optionalLongNoteSchema,
  createAccount: z.boolean().optional().default(false),
  roles: z.array(ROLE_TOKEN_ENUM).optional(),
  initialPassword: z
    .preprocess(cleanOptionalText, z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(128).nullable().optional()),
});

export const updateProfilePatchSchema = z.object({
  mode: z.literal('PROFILE'),
  hoLot: optionalCleanStringSchema,
  ten: optionalCleanStringSchema,
  hoTen: optionalCleanStringSchema,
  gioiTinh: optionalCleanStringSchema,
  ngaySinh: optionalCleanStringSchema,
  noiSinh: optionalCleanStringSchema,
  quocTich: optionalCleanStringSchema,
  soCMND: optionalCleanStringSchema,
  maLop: optionalCleanStringSchema,
  trangThai: STUDENT_STATUS_ENUM.optional(),
  soDienThoai: optionalPhoneSchema,
  email1: optionalEmailSchema,
  email2: optionalEmailSchema,
  ghiChu: optionalLongNoteSchema,
});

export const updateAccountPatchSchema = z.object({
  mode: z.literal('ACCOUNT'),
  action: z.enum(['CREATE_ACCOUNT', 'LOCK', 'UNLOCK', 'UPDATE_ROLE']),
  roles: z.array(ROLE_TOKEN_ENUM).optional(),
});

export const patchAdminStudentSchema = z.discriminatedUnion('mode', [
  updateProfilePatchSchema,
  updateAccountPatchSchema,
]);

export const deleteAdminStudentSchema = z.object({
  confirmMaSV: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập Mã SV để xác nhận xóa vĩnh viễn')
    .transform((v) => v.toUpperCase()),
});

export const syncAdminStudentSchema = z.object({
  targets: z
    .array(SYNC_TARGET_ENUM)
    .min(1, 'Vui lòng chọn ít nhất một mục dữ liệu cần đồng bộ'),
});

export function normalizeRoleListToDbString(roles?: string[]): string {
  const cleaned = new Set<string>();
  for (const r of roles || []) {
    const token = r.trim().toLowerCase();
    if (token === 'admin' || token === 'lop_truong' || token === 'sinh_vien') {
      cleaned.add(token);
    }
  }
  const hasAdmin = cleaned.has('admin');
  const hasMonitor = cleaned.has('lop_truong');
  if (hasAdmin && hasMonitor) return 'admin,lop_truong';
  if (hasAdmin) return 'admin';
  if (hasMonitor) return 'lop_truong';
  return 'sinh_vien';
}

export type CreateAdminStudentInput = z.infer<typeof createAdminStudentSchema>;
export type PatchAdminStudentInput = z.infer<typeof patchAdminStudentSchema>;
export type DeleteAdminStudentInput = z.infer<typeof deleteAdminStudentSchema>;
export type SyncAdminStudentInput = z.infer<typeof syncAdminStudentSchema>;
