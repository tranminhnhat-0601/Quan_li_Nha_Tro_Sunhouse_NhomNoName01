import { z } from 'zod';
export { z };
export const id = z.number().int().positive().max(2147483647);
export const money = z.number().int().min(0).max(999999999999);
export const price = money.min(1);
export const text = (n) => z.string().trim().min(1).max(n);
export const note = (n) =>
  z
    .string()
    .trim()
    .max(n)
    .nullish()
    .transform((s) => s || null);
export const date = z.iso.date().refine((s) => s >= '1900-01-01' && s < '9999-01-01');
export const month = z.string().regex(/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/);
export const phone = z
  .string()
  .trim()
  .regex(/^(\+?\d{8,14})?$/, 'Số điện thoại không hợp lệ.')
  .nullish()
  .transform((s) => s || null);
export const password = z.string().min(8, 'Mật khẩu mới cần ít nhất 8 ký tự.').max(128);
export const username = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_.-]{3,50}$/, 'Tên đăng nhập cần từ 3 đến 50 chữ, số hoặc dấu . _ -');
export const guest = z.object({
  hoTen: text(100),
  cccd: z.string().regex(/^\d{12}$/, 'CCCD phải đủ 12 chữ số.'),
  sdt: phone,
  queQuan: note(100),
  ngaySinh: date.nullish(),
  gioiTinh: z.enum(['Nam', 'Nữ', 'Khác']).nullish(),
});
export function check(condition, message, status = 409) {
  if (!condition) throw Object.assign(new Error(message), { status, public: true });
}
