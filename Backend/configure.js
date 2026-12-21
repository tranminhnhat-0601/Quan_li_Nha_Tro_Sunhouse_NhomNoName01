// Khởi tạo bí mật cục bộ cho container SQL Server của bản chạy thử.
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const template = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
const secret = 'Sh!7' + randomBytes(24).toString('hex');
try {
  await writeFile(
    new URL('../.env', import.meta.url),
    template.replace(/^DB_PASSWORD=$/m, 'DB_PASSWORD=' + secret),
    { flag: 'wx', mode: 0o600 },
  );
  console.log('Đã tạo .env cho Docker. Giữ lại tệp này để kết nối vào lần sau.');
} catch (err) {
  if (err.code !== 'EEXIST') throw err;
  console.log('Đã có .env, giữ nguyên cấu hình.');
}
