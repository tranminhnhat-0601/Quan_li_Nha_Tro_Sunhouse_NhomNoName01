import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createApp } from '../Backend/app.js';
import { connect, initialize, one, rows, today } from '../Backend/db.js';

test('Sunhouse từ HTTP đến SQL Server', async (t) => {
  const db = 'Sunhouse_Test_' + randomBytes(8).toString('hex');
  const admin = await connect('master');
  let pool, server;
  t.after(async () => {
    if (server) await new Promise((done) => server.close(done));
    await pool?.close();
    await admin.request().batch("IF DB_ID(N'" + db + "') IS NOT NULL DROP DATABASE [" + db + ']');
    await admin.close();
  });
  await initialize(admin, db);
  pool = await connect(db);
  server = createApp(pool).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  function client() {
    let cookie = '';
    return async (path = 'du-lieu', data, status = 200) => {
      const r = await fetch(base + path, {
        method: data ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-Sunhouse': '1', cookie },
        body: JSON.stringify(data),
      });
      if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
      const result = await r.json();
      assert.equal(r.status, status, path + ' ' + (result.error || ''));
      return result;
    };
  }
  const owner = client(),
    manager = client(),
    guest = client();
  const now = today(),
    thang = now.slice(0, 7);
  const login = (fn, tk, mk = '123456', status) => fn('login', { tk, mk }, status);
  await t.test('Đăng nhập, giới hạn vai trò và phạm vi khách', async () => {
    await owner('du-lieu', undefined, 401);
    await login(owner, 'chutro', 'sai', 401);
    await login(owner, 'chutro');
    await login(manager, 'quanly01');
    await login(guest, 'khach102');
    const a = await owner(),
      g = await guest();
    assert.equal(a.phong.length, 18);
    assert.equal(a.hoadon.length, 68);
    assert.equal(a.hoadon[0].tong, 3582000);
    assert.equal(
      a.hoadon[0].lines.reduce((s, l) => s + l.sl * l.dg, 0),
      3582000,
    );
    assert.equal(a.users.length, 3);
    assert.ok(!JSON.stringify(a).includes('scrypt$'));
    assert.equal(g.phong.length, 1);
    assert.equal(g.phong[0].ten, 'P102');
    assert.equal(g.hoadon.length, 6);
    assert.ok(!g.users && !g.khach[0].cccd && !g.phieuthu);
    assert.ok(!(await manager()).users);
    await guest('khach', {}, 403);
    await guest('phieu-thu', {}, 403);
    await manager('phong', {}, 403);
    await manager('tai-khoan', {}, 403);
    const path = 'bao-cao?tu=' + thang + '&den=' + thang;
    await manager(path, undefined, 403);
    const report = await owner(path);
    assert.equal(
      report[0].thucThu,
      a.phieuthu.filter((p) => p.ngay.startsWith(thang)).reduce((s, p) => s + p.soTien, 0),
    );
    await guest('yeu-cau', { hopDongId: a.hopdong[1].id, moTa: 'Khác phòng', mucDo: 'Khẩn' }, 403);
  });
  await t.test('Quản trị, tạo và khóa tài khoản, phòng và đơn giá', async () => {
    await owner('loai-phong', { ten: 'Loại mới', gia: 3400000, dienTich: 21.5 });
    const l = (await owner()).loai.at(-1);
    assert.equal(l.dienTich, 21.5);
    const p = { ten: 'P401', loaiId: l.id, trangThai: 'Trong', tang: 4 };
    await owner('phong', p);
    await owner('phong', p, 409);
    const id = (await owner()).phong.find((x) => x.ten === p.ten).id;
    await owner('phong', { ...p, id, trangThai: 'NgungSD' });
    await owner('phong/xoa', { id });
    await owner('loai-phong/xoa', { id: l.id });
    const d = (await owner()).dichvu[0];
    await owner('dich-vu', { ...d, gia: 5000, ngay: '2099-01-01' });
    assert.equal((await owner()).dv.dien, 3500);
    const u = { tk: 'quanly02', ten: 'Quản lý mới', vaiTro: 'QuanLy', trangThai: 'HoatDong' };
    const created = await owner('tai-khoan', { ...u, mk: 'MatKhauThu123' });
    const other = client();
    await login(other, u.tk, 'MatKhauThu123');
    await owner('tai-khoan', { ...u, id: created.id, trangThai: 'Khoa' });
    await other('du-lieu', undefined, 401);
    await login(other, u.tk, 'MatKhauThu123', 403);
  });
  await t.test('Đặt cọc, sai khách, hoàn tác, ký hợp đồng, lưu trú', async () => {
    const a = await manager(),
      phongId = a.phong.find((p) => p.ten === 'P106').id;
    const k = { cccd: '000000001111', hoTen: 'Khách thử', gioiTinh: 'Khác', queQuan: 'Long An' };
    const { id: khachId } = await manager('khach', k);
    await manager('khach', k, 409);
    await manager('khach', { ...k, cccd: '123' }, 400);
    await manager('dat-coc', { phongId, khachId, ngayCoc: now, hetHan: now, soTien: 2500000 });
    const hd = { phongId, khachId, gia: 2500000, coc: 2500000, ngayBD: now, ngayKT: '2099-12-31' };
    await manager('hop-dong', { ...hd, khachId: a.khach[0].id }, 409);
    await manager('hop-dong', { ...hd, nguoiO: [k] }, 409);
    assert.equal((await owner()).phong.find((p) => p.id === phongId).trangThai, 'DaGiu');
    const { id } = await manager('hop-dong', {
      ...hd,
      nguoiO: [{ ...k, hoTen: 'Bạn ở cùng', cccd: '000000001112' }],
    });
    await manager('hop-dong', hd, 409);
    await manager('luu-tru', { id });
    const b = await owner();
    assert.equal(b.phieucoc[0].trangThai, 'DaDung');
    assert.equal(b.phong.find((p) => p.id === phongId).trangThai, 'DaThue');
    assert.equal(b.hopdong.find((h) => h.id === id).nguoiO.filter((c) => c.ngayKhaiBao === now).length, 2);
  });
  await t.test('Chỉ số liên tục, xem trước, lập hóa đơn, chặn thu trùng đồng thời', async () => {
    const a = await manager(),
      phongId = a.phong.find((p) => p.ten === 'P103').id;
    const chiSo = ['dien', 'nuoc'].map((loai, i) => {
      const cu = a.chiso
        .filter((c) => c.phongId === phongId && c.loai === loai)
        .sort((x, y) => y.thang.localeCompare(x.thang))[0].moi;
      return { phongId, loai, cu, moi: cu + (i ? 8 : 92) };
    });
    await manager('chi-so', { thang, chiSo: [chiSo[0], { ...chiSo[1], cu: 0 }] }, 409);
    assert.ok(!(await manager()).chiso.some((c) => c.thang === thang));
    await manager('chi-so', { thang, chiSo });
    const prev = await manager('hoa-don/xem-truoc', { thang });
    assert.equal(prev.list.length, 1);
    assert.equal(prev.list[0].tong, 3082000);
    await manager('hoa-don', { thang, maXacNhan: 'sai' }, 409);
    await manager('hoa-don', prev);
    await manager('hoa-don', prev, 409);
    await manager('chi-so', { thang, chiSo }, 409);
    const i = (await manager()).hoadon.at(-1);
    const pt = { hoaDonId: Number(i.id.slice(3)), ngay: now, hinhThuc: 'Tiền mặt', soTien: 100000 };
    await manager('phieu-thu', pt);
    assert.equal((await owner()).hoadon.at(-1).trangThai, 'MotPhan');
    const rest = { ...pt, soTien: i.tong - pt.soTien };
    const results = await Promise.allSettled([manager('phieu-thu', rest), owner('phieu-thu', rest)]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.match(results.find((r) => r.status === 'rejected').reason.message, /vượt/);
    assert.equal((await manager()).hoadon.at(-1).trangThai, 'DaThu');
  });
  await t.test('Khách gửi yêu cầu, quản lý báo phí, chủ duyệt, quản lý hoàn thành', async () => {
    const g = await guest();
    const { id } = await guest('yeu-cau', {
      hopDongId: g.hopdong[0].id,
      moTa: 'Kiểm tra bơm',
      mucDo: 'Khẩn',
    });
    const data = { id, nguoiSua: 'Thợ', chiPhi: 720000, ghiChu: 'Đề nghị thay bơm' };
    await manager('sua-chua', { ...data, action: 'done' }, 409);
    await manager('sua-chua', { ...data, action: 'send' });
    await manager('sua-chua', { ...data, action: 'ok' }, 403);
    await owner('sua-chua', { ...data, action: 'ok' });
    await manager('sua-chua', { ...data, action: 'done', chiPhi: 800000 }, 409);
    await manager('sua-chua', { ...data, action: 'done' });
    assert.equal((await guest()).yeucau.find((y) => y.id === id).trangThai, 'HoanThanh');
  });
  await t.test('Thanh lý, trừ cọc theo nợ, thu hết nợ sau thanh lý', async () => {
    for (const [ten, cp] of [
      ['P102', 50000],
      ['P304', 50000],
      ['P106', 2600000],
    ]) {
      const a = await manager(),
        p = a.phong.find((x) => x.ten === ten);
      const h = a.hopdong.find((x) => x.phongId === p.id && x.trangThai === 'HieuLuc');
      const last = (loai) =>
        a.chiso
          .filter((c) => c.phongId === p.id && c.loai === loai)
          .sort((x, y) => y.thang.localeCompare(x.thang))[0]?.moi || 0;
      const no = a.hoadon.filter((i) => i.hopDongId === h.id).reduce((s, i) => s + i.conNo, 0);
      const data = {
        id: h.id,
        ngay: now,
        dien: last('dien') + 10,
        nuoc: last('nuoc') + 1,
        khauTru: [{ ten: 'Cửa', cp }],
        cocHoan: h.coc - no - 55000 - cp,
      };
      await manager('thanh-ly', { ...data, cocHoan: 99 }, 409);
      await manager('thanh-ly', data);
      await manager('thanh-ly', data, 409);
      const b = await manager(),
        open = b.hoadon.filter((i) => i.hopDongId === h.id && i.conNo > 0);
      assert.equal(b.phong.find((x) => x.id === p.id).trangThai, 'Trong');
      assert.equal(
        open.reduce((s, i) => s + i.conNo, 0),
        Math.max(0, -data.cocHoan),
      );
      assert.equal(b.phieuthu.length, a.phieuthu.length);
      for (const i of open)
        await owner('phieu-thu', {
          hoaDonId: Number(i.id.slice(3)),
          ngay: now,
          soTien: i.conNo,
          hinhThuc: 'Chuyển khoản',
        });
      assert.equal((await manager()).hopdong.find((x) => x.id === h.id).trangThai, 'KetThuc');
    }
  });
  await t.test('Phiếu hết hạn trả lại phòng và kiểm tra trực tiếp trigger thu tiền', async () => {
    const a = await owner();
    const phong = a.phong.find((p) => p.ten === 'P305');
    await rows(
      pool,
      `INSERT dbo.PHIEUDATCOC(MaPhong,MaKhach,NgayDat,NgayHetHan,SoTien)
       VALUES(@p,@k,'20200101','20200102',2500000)`,
      { p: phong.id, k: a.khach[0].id },
    );
    const b = await manager();
    assert.equal(b.phieucoc[0].trangThai, 'HetHan');
    assert.equal(b.phong.find((x) => x.id === phong.id).trangThai, 'Trong');
    const phieu = b.phieuthu[0],
      ma = Number(phieu.hoaDonId.slice(3));
    await assert.rejects(
      rows(pool, 'UPDATE dbo.PHIEUTHU SET SoTien=SoTien+1 WHERE MaPhieuThu=@pt', { pt: phieu.id }),
    );
    await rows(pool, 'UPDATE dbo.PHIEUTHU SET SoTien=SoTien-1 WHERE MaPhieuThu=@pt', { pt: phieu.id });
    assert.equal((await one(pool, 'SELECT ConNo n FROM dbo.vw_CongNo WHERE MaHoaDon=@ma', { ma })).n, 1);
    await rows(pool, 'DELETE dbo.PHIEUTHU WHERE MaPhieuThu=@pt', { pt: phieu.id });
    assert.equal(
      (await one(pool, 'SELECT TrangThai t FROM dbo.HOADON WHERE MaHoaDon=@ma', { ma })).t,
      'ChuaThu',
    );
  });
  await t.test('Chạy lại script không ghi đè dữ liệu', async () => {
    const before = await one(pool, 'SELECT COUNT(*) n FROM dbo.BIENBANTHANHLY');
    await initialize(admin, db);
    assert.deepEqual(await one(pool, 'SELECT COUNT(*) n FROM dbo.BIENBANTHANHLY'), before);
    assert.equal((await rows(pool, 'SELECT * FROM sys.tables WHERE is_ms_shipped=0')).length, 14);
    await owner('logout', {});
    await owner('du-lieu', undefined, 401);
  });
});
