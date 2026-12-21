import { setTimeout as delay } from 'node:timers/promises';
import { connect, database, initialize, rows } from './db.js';
import { hashPassword } from './password.js';
const empty = process.argv.includes('--empty');
const initial = process.env.SUNHOUSE_INITIAL_PASSWORD;
if (empty && (!initial || initial.length < 8 || initial.length > 128))
  throw Error('Đặt SUNHOUSE_INITIAL_PASSWORD từ 8 đến 128 ký tự trong .env để khởi tạo chủ trọ.');
let pool;
for (let attempt = 1; !pool; attempt++) {
  try {
    pool = await connect('master');
  } catch (err) {
    if (!['ESOCKET', 'ETIMEOUT', 'ECONNCLOSED'].includes(err.code) || attempt >= 25) throw err;
    if (attempt === 1) console.log('Đang đợi SQL Server khởi động…');
    await delay(2000);
  }
}
try {
  await initialize(pool, database, !empty);
  if (empty) {
    const db = await connect();
    try {
      await rows(
        db,
        `IF NOT EXISTS(SELECT 1 FROM dbo.NGUOIDUNG)
         INSERT dbo.NGUOIDUNG(HoTen,TenDangNhap,MatKhau,VaiTro) VALUES(N'Chủ trọ','chutro',@hash,'ChuTro')`,
        { hash: await hashPassword(initial) },
      );
    } finally {
      await db.close();
    }
  }
  console.log('Đã khởi tạo ' + database + '.');
} finally {
  await pool.close();
}
