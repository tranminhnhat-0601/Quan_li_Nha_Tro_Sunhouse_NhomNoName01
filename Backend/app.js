import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { one, rows, today, atomic } from './db.js';
import { z, username, check } from './validation.js';
import { verifyPassword } from './password.js';
import { state } from './state.js';
import { rentals } from './rentals.js';
import { billing } from './billing.js';
import { monthlyReport } from './report.js';
import { repairs } from './repairs.js';

const token = (req) => req.headers.cookie?.match(/(?:^|;\s*)sunhouse=([a-f0-9]{64})(?:;|$)/)?.[1];
const cookie = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'strict',
  path: '/',
};
const permissions = { owner: ['ChuTro'], staff: ['ChuTro', 'QuanLy'], guest: ['KhachThue'] };
const account = `SELECT MaND id,TenDangNhap tk,HoTen ten,VaiTro vaiTro,MaKhach khachId,MatKhau hash,TrangThai tt FROM dbo.NGUOIDUNG`;
const expire = (db) => rows(db, 'EXEC dbo.usp_HetHanDatCoc @d', { d: today() });

export function createApp(pool) {
  const app = express(),
    api = express.Router(),
    sessions = new Map();
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'font-src': ["'self'", 'https://fonts.gstatic.com'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        },
      },
      strictTransportSecurity: cookie.secure,
    }),
  );
  app.use(express.static(fileURLToPath(new URL('../Frontend/', import.meta.url))));
  app.use('/api', api);
  api.use(
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      if (req.method !== 'GET') {
        check(
          req.is('application/json') &&
            req.get('X-Sunhouse') === '1' &&
            !['cross-site', 'same-site'].includes(req.get('Sec-Fetch-Site')),
          'Yêu cầu không hợp lệ.',
          403,
        );
      }
      next();
    },
    express.json({ limit: '128kb' }),
  );
  api.get('/health', async (req, res) => {
    await rows(pool, 'SELECT TOP 1 MaPhong FROM dbo.vw_Phong');
    res.json({ ok: true });
  });
  api.post(
    '/login',
    rateLimit({
      windowMs: 60000,
      limit: 12,
      skipSuccessfulRequests: true,
      message: { error: 'Thử đăng nhập quá nhiều lần. Vui lòng đợi một phút.' },
    }),
    async (req, res) => {
      const v = z
        .object({ tk: username, mk: z.string().min(1).max(128), ghiNho: z.boolean().default(false) })
        .parse(req.body);
      const u = await one(pool, account + ' WHERE TenDangNhap=@tk', { tk: v.tk });
      const match = await verifyPassword(v.mk, u?.hash);
      check(match, 'Thông tin đăng nhập không đúng.', 401);
      check(u.tt === 'HoatDong', 'Tài khoản đã bị khóa.', 403);
      const key = randomBytes(32).toString('hex');
      const maxAge = (v.ghiNho ? 168 : 8) * 3600000;
      for (const [k, s] of sessions) if (s.end <= Date.now()) sessions.delete(k);
      sessions.delete(token(req));
      sessions.set(key, { id: u.id, end: Date.now() + maxAge, hash: u.hash });
      res.cookie('sunhouse', key, v.ghiNho ? { ...cookie, maxAge } : cookie).json({ ok: true });
    },
  );
  api.post('/logout', (req, res) => {
    sessions.delete(token(req));
    res.clearCookie('sunhouse', cookie).json({ ok: true });
  });
  async function auth(db, req) {
    const s = sessions.get(token(req));
    check(s && s.end > Date.now(), 'Vui lòng đăng nhập lại.', 401);
    const u = await one(db, account + ' WHERE MaND=@id', { id: s.id });
    check(u && u.tt === 'HoatDong' && s.hash === u.hash, 'Phiên đăng nhập không còn hiệu lực.', 401);
    const { hash, tt, ...user } = u;
    return user;
  }
  api.get('/du-lieu', async (req, res) => {
    const result = await atomic(pool, async (db) => {
      const user = await auth(db, req);
      if (user.vaiTro !== 'KhachThue') await expire(db);
      return state(db, user);
    });
    res.json(result);
  });
  api.get('/bao-cao', async (req, res) => {
    const user = await auth(pool, req);
    check(user.vaiTro === 'ChuTro', 'Chỉ chủ trọ được xem báo cáo.', 403);
    res.json(await monthlyReport(pool, req.query));
  });
  function op(path, role, schema, handler) {
    api.post('/' + path, async (req, res) => {
      const result = await atomic(pool, async (db) => {
        const user = await auth(db, req);
        check(permissions[role].includes(user.vaiTro), 'Bạn không có quyền thực hiện thao tác này.', 403);
        const data = schema.parse(req.body);
        if (role !== 'guest') await expire(db);
        return handler(db, data, user);
      });
      if (path === 'tai-khoan')
        for (const [key, s] of sessions) {
          if (s.id === result.id && (key !== token(req) || req.body.mk)) sessions.delete(key);
        }
      res.json(result ?? { ok: true });
    });
  }
  rentals(op);
  billing(op);
  repairs(op);
  api.use((req, res) => res.status(404).json({ error: 'Không có chức năng này.' }));
  app.use((e, req, res, next) => {
    if (e.public) return res.status(e.status).json({ error: e.message });
    if (e instanceof z.ZodError) {
      const i = e.issues[0];
      const msg =
        i.code === 'custom' || /[^\x00-\x7F]/.test(i.message)
          ? i.message
          : 'Thiếu dữ liệu hoặc sai định dạng';
      return res.status(400).json({ error: msg + ' (' + i.path.join('.') + ')' });
    }
    if (e.type === 'entity.parse.failed' || e.type === 'entity.too.large')
      return res.status(400).json({ error: 'JSON không hợp lệ hoặc quá lớn.' });
    const cause = [...(e.precedingErrors || []), e].find((x) => x.number >= 51000 && x.number <= 51099);
    if (cause) return res.status(409).json({ error: cause.message });
    if ([2601, 2627].includes(e.number))
      return res
        .status(409)
        .json({ error: 'Dữ liệu đã tồn tại. Kiểm tra mã, tên, CCCD hoặc hợp đồng trùng.' });
    if ([547, 8115, 8152, 2628].includes(e.number))
      return res.status(409).json({ error: 'Dữ liệu vượt giới hạn hoặc đang được sử dụng bởi hồ sơ khác.' });
    console.error('Lỗi xử lý', req.path, e.code, e.number, e.procName, e.lineNumber);
    res.status(500).json({ error: 'Không thể xử lý yêu cầu. Kiểm tra kết nối và nhật ký máy chủ.' });
  });
  return app;
}
