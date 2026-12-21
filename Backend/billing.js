import { createHash } from 'node:crypto';
import { one, rows, today } from './db.js';
import { z, id, text, note, date, month, price, check } from './validation.js';

const meter = z.number().int().min(0).max(2147483647);
const reading = z.object({
  phongId: id,
  loai: z.enum(['dien', 'nuoc']),
  cu: meter,
  moi: meter,
  ghiChu: note(200),
});
const issue = z.object({ thang: month });
const fingerprint = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function putReading(db, c, ky, user) {
  check(c.moi >= c.cu, 'Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.');
  await rows(
    db,
    `
    DECLARE @dv int=(SELECT MaDV FROM dbo.DICHVU WHERE TenDV=@ten AND CachTinh='TheoChiSo');
    IF @dv IS NULL THROW 51007,N'Chưa cấu hình dịch vụ điện nước.',1;
    IF NOT EXISTS (SELECT 1 FROM dbo.HOPDONG WHERE MaPhong=@phongId AND TrangThai='HieuLuc' AND NgayBatDau<=EOMONTH(@ky))
        THROW 51007,N'Không có hợp đồng đang thuê cho kỳ này.',1;
    UPDATE dbo.CHISODICHVU SET ChiSoCu=@cu,ChiSoMoi=@moi,NgayGhi=@ngay,MaND=@nd,GhiChu=@ghiChu
        WHERE MaPhong=@phongId AND MaDV=@dv AND Nam=YEAR(@ky) AND Thang=MONTH(@ky);
    IF @@ROWCOUNT=0
        INSERT dbo.CHISODICHVU(MaPhong,MaDV,Nam,Thang,ChiSoCu,ChiSoMoi,NgayGhi,MaND,GhiChu)
        VALUES(@phongId,@dv,YEAR(@ky),MONTH(@ky),@cu,@moi,@ngay,@nd,@ghiChu);`,
    { ghiChu: null, ...c, ky, ten: c.loai === 'dien' ? 'Điện' : 'Nước', ngay: today(), nd: user.id },
  );
}

async function preview(db, thang) {
  const ngay = today(),
    ky = thang + '-01';
  const data = await rows(
    db,
    `
    SELECT h.MaHopDong id,p.TenPhong phong,l.NoiDung ten,l.SoLuong sl,l.DonGia dg,i.MaHoaDon daLap,
       CASE WHEN d.CachTinh='TheoChiSo' THEN 1 ELSE 0 END doDem
    FROM dbo.HOPDONG h JOIN dbo.PHONG p ON h.MaPhong=p.MaPhong
    JOIN dbo.fn_DongHoaDon(@ky,@ngay,0) l ON h.MaHopDong=l.MaHopDong
    LEFT JOIN dbo.DICHVU d ON d.MaDV=l.MaDV
    OUTER APPLY(SELECT TOP 1 a.MaHoaDon FROM dbo.HOADON a JOIN dbo.HOPDONG b ON a.MaHopDong=b.MaHopDong
        WHERE b.MaPhong=h.MaPhong AND a.Nam=YEAR(@ky) AND a.Thang=MONTH(@ky)) i
    WHERE h.TrangThai='HieuLuc' AND h.NgayBatDau<=EOMONTH(@ky) AND (h.NgayKetThuc IS NULL OR h.NgayKetThuc>=@ky)
    ORDER BY p.TenPhong,l.MaDV`,
    { ky, ngay },
  );
  const list = [],
    thieu = [],
    daLap = [];
  for (const group of Object.values(Object.groupBy(data, (r) => r.id))) {
    const { id, phong } = group[0];
    if (group[0].daLap) daLap.push(phong);
    else if (group.some((l) => l.sl === null) || group.filter((l) => l.doDem).length !== 2) thieu.push(phong);
    else
      list.push({
        id,
        phong,
        tong: group.reduce((sum, l) => sum + l.sl * l.dg, 0),
        lines: group.map(({ ten, sl, dg }) => ({ ten, sl, dg })),
      });
  }
  const result = { thang, ngay, list, thieu, daLap };
  return { ...result, maXacNhan: fingerprint(result) };
}

export function billing(op) {
  op(
    'chi-so',
    'staff',
    z.object({ thang: month, chiSo: z.array(reading).min(1).max(500) }),
    async (db, v, u) => {
      const seen = new Set();
      for (const c of v.chiSo) {
        const key = c.phongId + c.loai;
        check(!seen.has(key), 'Trùng chỉ số cho cùng một phòng.');
        seen.add(key);
        await putReading(db, c, v.thang + '-01', u);
      }
      return { soLuong: seen.size };
    },
  );
  op('hoa-don/xem-truoc', 'staff', issue, (db, v) => preview(db, v.thang));
  op('hoa-don', 'staff', issue.extend({ maXacNhan: text(64) }), async (db, v, u) => {
    const p = await preview(db, v.thang);
    check(p.maXacNhan === v.maXacNhan, 'Dữ liệu đã thay đổi. Hãy xem trước lại các hóa đơn.');
    for (const item of p.list)
      await rows(db, 'EXEC dbo.usp_LapHoaDon @hd,@ky,@ngay,@nd', {
        hd: item.id,
        ky: p.thang + '-01',
        ngay: p.ngay,
        nd: u.id,
      });
    return { soLuong: p.list.length, thieu: p.thieu, daLap: p.daLap };
  });
  op(
    'phieu-thu',
    'staff',
    z.object({
      hoaDonId: id,
      ngay: date,
      soTien: price,
      hinhThuc: z.enum(['Tiền mặt', 'Chuyển khoản']),
      ghiChu: note(200),
    }),
    async (db, v, u) => {
      check(v.ngay <= today(), 'Ngày thu không được ở tương lai.');
      return one(db, 'EXEC dbo.usp_ThuTien @hoaDonId,@nd,@ngay,@soTien,@ht,@ghiChu', {
        ghiChu: null,
        ...v,
        ht: v.hinhThuc === 'Tiền mặt' ? 'TienMat' : 'ChuyenKhoan',
        nd: u.id,
      });
    },
  );
  op(
    'thanh-ly',
    'staff',
    z.object({
      id,
      ngay: date,
      dien: meter,
      nuoc: meter,
      khauTru: z.array(z.object({ ten: text(100), cp: price })).max(30),
      cocHoan: z.number().int(),
    }),
    async (db, v, u) => {
      const { id: hd, ngay } = v;
      check(ngay <= today(), 'Ngày trả phòng không được ở tương lai.');
      const h = await one(
        db,
        `SELECT MaPhong phongId FROM dbo.HOPDONG WHERE MaHopDong=@hd AND TrangThai='HieuLuc'
      AND NgayBatDau<=@ngay`,
        { hd, ngay },
      );
      check(h, 'Hợp đồng đã kết thúc hoặc ngày trả không hợp lệ.');
      const ky = ngay.slice(0, 7) + '-01';
      const invoice = await one(
        db,
        `SELECT MaHoaDon id FROM dbo.HOADON WHERE MaHopDong=@hd
      AND Thang=MONTH(@ky) AND Nam=YEAR(@ky)`,
        { hd, ky },
      );
      for (const loai of ['dien', 'nuoc']) {
        const r = await one(
          db,
          `SELECT TOP 1 ChiSoCu cu,ChiSoMoi moi,GhiChu ghiChu,
        CONVERT(varchar(10),DATEFROMPARTS(Nam,Thang,1),23) ky FROM dbo.CHISODICHVU c JOIN dbo.DICHVU d ON d.MaDV=c.MaDV
        WHERE c.MaPhong=@phongId AND d.TenDV=@ten ORDER BY Nam DESC,Thang DESC`,
          { phongId: h.phongId, ten: loai === 'dien' ? 'Điện' : 'Nước' },
        );
        check(!r || r.ky <= ky, 'Đã có chỉ số của kỳ sau ngày trả.');
        if (invoice) {
          check(r?.ky === ky && r.moi === v[loai], 'Kỳ này đã có hóa đơn. Chỉ số cuối phải khớp số đã chốt.');
        } else {
          const cu = r?.ky === ky ? r.cu : r?.moi || 0;
          await putReading(
            db,
            { ...h, loai, cu, moi: v[loai], ghiChu: r?.ky === ky ? r.ghiChu : 'Chốt khi trả phòng' },
            ky,
            u,
          );
        }
      }
      if (!invoice) await rows(db, 'EXEC dbo.usp_LapHoaDon @hd,@ky,@ngay,@nd,1', { hd, ky, ngay, nd: u.id });
      const phi = v.khauTru.reduce((s, i) => s + i.cp, 0);
      const lyDo = v.khauTru.map((i) => i.ten + ' (' + i.cp.toLocaleString('vi-VN') + ' đ)').join(', ');
      check(lyDo.length <= 300 && phi <= 999999999999, 'Chi tiết khấu trừ quá dài hoặc vượt hạn mức.');
      const result = await one(db, 'EXEC dbo.usp_ThanhLy @hd,@nd,@ngay,@phi,@lyDo', {
        hd,
        nd: u.id,
        ngay,
        phi,
        lyDo,
      });
      check(
        result.cocHoan === v.cocHoan,
        'Quyết toán đã thay đổi. Hãy tải lại và kiểm tra số tiền trước khi lưu.',
      );
      return result;
    },
  );
}
