import sql from 'mssql';
import { readFile } from 'node:fs/promises';

export const database = process.env.DB_NAME || 'Sunhouse';
if (!/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(database) || /^(master|model|tempdb|msdb)$/i.test(database))
  throw Error('DB_NAME không hợp lệ.');
export async function connect(db = database) {
  if (!process.env.DB_PASSWORD) throw Error('Hãy tạo .env và đặt DB_PASSWORD.');
  return new sql.ConnectionPool({
    server: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 1433),
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD,
    database: db,
    options: {
      encrypt: process.env.DB_ENCRYPT !== 'false',
      trustServerCertificate: process.env.DB_TRUST_CERT === 'true',
      enableArithAbort: true,
      useUTC: true,
    },
    requestTimeout: 30000,
  }).connect();
}
export async function initialize(pool, name = database, seed = true) {
  if (!/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(name)) throw Error('Tên CSDL không hợp lệ.');
  for (const file of ['01_TaoBang', '02_ViewProcTrigger', ...(seed ? ['03_DuLieuMau'] : [])]) {
    const src = await readFile(new URL('../Database/' + file + '.sql', import.meta.url), 'utf8');
    const script = src.trimStart()
      .replaceAll('[Sunhouse]', '[' + name + ']')
      .replaceAll("DB_ID(N'Sunhouse')", "DB_ID(N'" + name + "')");
    // USE chỉ có hiệu lực trong một batch trên đúng kết nối của pool.
    let db = 'master';
    for (const part of script.split(/^\s*GO\s*$/gim)) {
      if (!part.trim()) continue;
      await pool
        .request()
        .input('script', sql.NVarChar(sql.MAX), part)
        .query('EXEC [' + db + '].sys.sp_executesql @script');
      if (part.includes('USE [' + name + ']')) db = name;
    }
  }
}
export function request(db, values = {}) {
  const r = db.request();
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === 'number' && Math.abs(v) > 2147483647) r.input(k, sql.Decimal(18, 2), v);
    else if (typeof v === 'number' && !Number.isInteger(v)) r.input(k, sql.Decimal(12, 1), v);
    else r.input(k, v ?? null);
  }
  return r;
}
export async function rows(db, statement, values) {
  return (await request(db, values).query(statement)).recordset ?? [];
}
export async function one(db, statement, values) {
  return (await rows(db, statement, values))[0];
}
// Một cơ sở nhỏ. Khóa theo giao dịch ngăn hai người đồng thời giữ phòng, chốt hoặc thu tiền.
export async function atomic(pool, fn) {
  const tx = pool.transaction();
  await tx.begin();
  try {
    await rows(
      tx,
      `DECLARE @r int;
      EXEC @r=sys.sp_getapplock @Resource=N'Sunhouse:ghi',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=8000;
      IF @r<0 THROW 51000,N'Hệ thống đang bận, vui lòng thử lại.',1;`,
    );
    const result = await fn(tx);
    await tx.commit();
    return result;
  } catch (e) {
    await tx.rollback().catch(() => {});
    throw e;
  }
}
export function today() {
  return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
}
