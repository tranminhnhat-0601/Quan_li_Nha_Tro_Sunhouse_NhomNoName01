import { connect, database, request } from './db.js';
const pool = await connect();
try {
  const { folder } = (
    await pool
      .request()
      .query("SELECT CONVERT(nvarchar(4000),SERVERPROPERTY('InstanceDefaultBackupPath')) folder")
  ).recordset[0];
  const dir = process.env.BACKUP_DIR || folder;
  if (!dir) throw Error('Hãy cấu hình BACKUP_DIR trên máy chủ SQL.');
  const path =
    dir.replace(/[\\/]$/, '') +
    (dir.includes('\\') ? '\\' : '/') +
    database +
    '_' +
    new Date().toISOString().replace(/[:.]/g, '-') +
    '.bak';
  await request(pool, { path }).query(
    'BACKUP DATABASE [' +
      database +
      '] TO DISK=@path WITH COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY FROM DISK=@path WITH CHECKSUM;',
  );
  console.log('Đã sao lưu và kiểm tra trên máy SQL Server tại ' + path);
} finally {
  await pool.close();
}
