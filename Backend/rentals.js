import { rows, one, today } from './db.js';
import { z, id, price, text, note, date, phone, guest, password, username, check } from './validation.js';
import { hashPassword } from './password.js';

async function saveGuest(db, v) {
  const existing = await one(db, 'SELECT MaKhach id FROM dbo.KHACHTHUE WHERE SoCCCD=@cccd', { cccd: v.cccd });
  check(!existing || existing.id === v.id, 'CCCD đã tồn tại. Hãy mở hồ sơ cũ (RB1).');
  check(!v.ngaySinh || v.ngaySinh <= today(), 'Ngày sinh không hợp lệ.');
  const result = await one(
    db,
    v.id
      ? `UPDATE dbo.KHACHTHUE SET HoTen=@hoTen,SoCCCD=@cccd,SoDienThoai=@sdt,QueQuan=@queQuan,
       NgaySinh=@ngaySinh,GioiTinh=@gioiTinh OUTPUT inserted.MaKhach id WHERE MaKhach=@id`
      : `INSERT dbo.KHACHTHUE(HoTen,SoCCCD,SoDienThoai,QueQuan,NgaySinh,GioiTinh) OUTPUT inserted.MaKhach id
       VALUES(@hoTen,@cccd,@sdt,@queQuan,@ngaySinh,@gioiTinh)`,
    { ngaySinh: null, gioiTinh: null, sdt: null, queQuan: null, ...v },
  );
  check(result, 'Không tìm thấy khách.', 404);
  return result;
}
export function rentals(op) {
  op(
    'loai-phong',
    'owner',
    z.object({
      id: id.nullish(),
      ten: text(50),
      gia: price,
      dienTich: z.number().min(0.1).max(9999.9),
      moTa: note(200),
    }),
    async (db, v) => {
      await rows(
        db,
        v.id
          ? 'UPDATE dbo.LOAIPHONG SET TenLoai=@ten,GiaThue=@gia,DienTich=@dienTich,MoTa=@moTa WHERE MaLoai=@id'
          : 'INSERT dbo.LOAIPHONG(TenLoai,GiaThue,DienTich,MoTa) VALUES(@ten,@gia,@dienTich,@moTa)',
        { moTa: null, ...v },
      );
    },
  );
  op('loai-phong/xoa', 'owner', z.object({ id }), async (db, v) => {
    await rows(db, 'DELETE dbo.LOAIPHONG WHERE MaLoai=@id', v);
  });
  op(
    'phong',
    'owner',
    z.object({
      id: id.nullish(),
      ten: text(20),
      tang: id.max(255),
      loaiId: id,
      trangThai: z.enum(['Trong', 'DaGiu', 'DaThue', 'NgungSD']),
      ghiChu: note(200),
    }),
    async (db, v) => {
      const p = v.id
        ? await one(db, 'SELECT TrangThai tt FROM dbo.PHONG WHERE MaPhong=@id', { id: v.id })
        : null;
      check(!v.id || p, 'Không tìm thấy phòng.', 404);
      if (v.trangThai === 'NgungSD') v.trangThai = 'NgungSuDung';
      check(
        ['DaGiu', 'DaThue'].includes(p?.tt)
          ? p.tt === v.trangThai
          : ['Trong', 'NgungSuDung'].includes(v.trangThai),
        'Phải thay đổi trạng thái giữ/thuê qua phiếu cọc hoặc hợp đồng.',
      );
      await rows(
        db,
        v.id
          ? 'UPDATE dbo.PHONG SET TenPhong=@ten,Tang=@tang,MaLoai=@loaiId,TrangThai=@trangThai,GhiChu=@ghiChu WHERE MaPhong=@id'
          : 'INSERT dbo.PHONG(TenPhong,Tang,MaLoai,TrangThai,GhiChu) VALUES(@ten,@tang,@loaiId,@trangThai,@ghiChu)',
        { ghiChu: null, ...v },
      );
    },
  );
  op('phong/xoa', 'owner', z.object({ id }), async (db, v) => {
    await rows(
      db,
      "DELETE dbo.PHONG WHERE MaPhong=@id AND TrangThai IN ('Trong','NgungSuDung'); IF @@ROWCOUNT=0 THROW 51013,N'Phòng đang được sử dụng.',1;",
      v,
    );
  });
  op(
    'dich-vu',
    'owner',
    z.object({ id: id.nullish(), ten: text(50), donVi: text(15), gia: price, ngay: date }),
    async (db, v) => {
      if (!v.id) {
        await rows(
          db,
          `INSERT dbo.DICHVU(TenDV,DonViTinh,DonGia,NgayApDung,CachTinh)
         VALUES(@ten,@donVi,@gia,@ngay,CASE WHEN @ten IN(N'Điện',N'Nước') THEN 'TheoChiSo' ELSE 'CoDinh' END)`,
          v,
        );
        return;
      }
      const d = await one(
        db,
        `SELECT TenDV ten,DonGia gia,CONVERT(varchar(10),NgayApDung,23) ngay,LichSuGia ls
      FROM dbo.DICHVU WHERE MaDV=@id`,
        { id: v.id },
      );
      check(d && d.ten === v.ten, 'Không tìm thấy dịch vụ hoặc tên đã thay đổi.');
      check(v.ngay >= d.ngay, 'Ngày áp dụng phải từ lần chỉnh giá gần nhất.');
      const history = JSON.parse(d.ls);
      if (v.ngay > d.ngay) history.push({ NgayApDung: d.ngay, DonGia: d.gia });
      await rows(
        db,
        'UPDATE dbo.DICHVU SET DonViTinh=@donVi,DonGia=@gia,NgayApDung=@ngay,LichSuGia=@ls WHERE MaDV=@id',
        { ...v, ls: JSON.stringify(history) },
      );
    },
  );
  op(
    'tai-khoan',
    'owner',
    z.object({
      id: id.nullish(),
      ten: text(100),
      tk: username,
      mk: password.optional(),
      vaiTro: z.enum(['ChuTro', 'QuanLy', 'KhachThue']),
      khachId: id.nullish(),
      sdt: phone,
      trangThai: z.enum(['HoatDong', 'Khoa']),
    }),
    async (db, v, u) => {
      check(
        v.id !== u.id || (v.vaiTro === 'ChuTro' && v.trangThai === 'HoatDong'),
        'Không tự khóa hoặc hạ quyền tài khoản đang dùng.',
      );
      check(
        (v.vaiTro === 'KhachThue') === Boolean(v.khachId),
        'Chỉ tài khoản khách phải gắn với hồ sơ khách (RB12).',
      );
      check(v.id || v.mk, 'Vui lòng nhập mật khẩu ban đầu.');
      const mk = v.mk ? await hashPassword(v.mk) : null;
      const result = await one(
        db,
        v.id
          ? `UPDATE dbo.NGUOIDUNG SET HoTen=@ten,TenDangNhap=@tk,MatKhau=COALESCE(@mk,MatKhau),VaiTro=@vaiTro,
       MaKhach=@khachId,SoDienThoai=@sdt,TrangThai=@trangThai OUTPUT inserted.MaND id WHERE MaND=@id`
          : `INSERT dbo.NGUOIDUNG(HoTen,TenDangNhap,MatKhau,VaiTro,MaKhach,SoDienThoai,TrangThai)
       OUTPUT inserted.MaND id VALUES(@ten,@tk,@mk,@vaiTro,@khachId,@sdt,@trangThai)`,
        { khachId: null, sdt: null, ...v, mk },
      );
      check(result, 'Không tìm thấy tài khoản.', 404);
      return result;
    },
  );
  op('khach', 'staff', guest.extend({ id: id.nullish() }), saveGuest);
  op(
    'dat-coc',
    'staff',
    z.object({ phongId: id, khachId: id, ngayCoc: date, hetHan: date, soTien: price }),
    async (db, v) => {
      check(v.ngayCoc <= today() && v.hetHan >= today(), 'Ngày đặt và hạn giữ phải bao gồm hôm nay.');
      await rows(
        db,
        `INSERT dbo.PHIEUDATCOC(MaPhong,MaKhach,NgayDat,NgayHetHan,SoTien)
      VALUES(@phongId,@khachId,@ngayCoc,@hetHan,@soTien)`,
        v,
      );
    },
  );
  op('dat-coc/huy', 'staff', z.object({ id }), async (db, v) => {
    await rows(
      db,
      `UPDATE dbo.PHIEUDATCOC SET TrangThai='Huy' WHERE MaPhieu=@id AND TrangThai='ConHieuLuc';
      IF @@ROWCOUNT=0 THROW 51006,N'Phiếu đã hết hiệu lực.',1;`,
      v,
    );
  });
  op(
    'hop-dong',
    'staff',
    z.object({
      phongId: id,
      khachId: id.nullish(),
      khach: guest.nullish(),
      ngayBD: date,
      ngayKT: date.nullish(),
      gia: price,
      coc: price,
      nguoiO: z.array(guest).max(50).default([]),
    }),
    async (db, v) => {
      check(!v.ngayKT || v.ngayKT >= v.ngayBD, 'Ngày kết thúc phải từ ngày bắt đầu.');
      check(v.gia === v.coc, 'Tiền cọc bằng một tháng tiền thuê (QT2).');
      check(Boolean(v.khachId) !== Boolean(v.khach), 'Chọn khách đại diện hoặc nhập hồ sơ mới.');
      const khachId = v.khachId || (await saveGuest(db, v.khach)).id;
      const value = {
        phongId: v.phongId,
        khachId,
        ngayBD: v.ngayBD,
        ngayKT: v.ngayKT,
        gia: v.gia,
        coc: v.coc,
        ngay: today(),
      };
      const hd = await one(
        db,
        `
      IF EXISTS(SELECT 1 FROM dbo.BIENBANTHANHLY b JOIN dbo.HOPDONG h ON h.MaHopDong=b.MaHopDong
          WHERE h.MaPhong=@phongId AND b.NgayTra>@ngayBD)
        THROW 51005,N'Ngày bắt đầu trùng thời gian thuê trước.',1;
      INSERT dbo.HOPDONG(MaPhong,MaKhach,MaPhieu,NgayLap,NgayBatDau,NgayKetThuc,GiaThue,TienCoc)
      VALUES(@phongId,@khachId,(SELECT MaPhieu FROM dbo.PHIEUDATCOC WHERE MaPhong=@phongId AND TrangThai='ConHieuLuc'),
             @ngay,@ngayBD,@ngayKT,@gia,@coc);
      SELECT CONVERT(int,SCOPE_IDENTITY()) id;`,
        value,
      );
      const persons = new Set([khachId]);
      for (const other of v.nguoiO) {
        const found = await one(db, 'SELECT MaKhach id,HoTen ten FROM dbo.KHACHTHUE WHERE SoCCCD=@cccd', {
          cccd: other.cccd,
        });
        check(!found || found.ten === other.hoTen, 'Họ tên người ở cùng không khớp hồ sơ CCCD đã có.');
        const k = found || (await saveGuest(db, other));
        check(!persons.has(k.id), 'Trùng người ở trong hợp đồng.');
        persons.add(k.id);
      }
      for (const k of persons)
        await rows(db, 'INSERT dbo.CUTRU(MaHopDong,MaKhach,NgayVao) VALUES(@hd,@k,@bd)', {
          hd: hd.id,
          k,
          bd: v.ngayBD,
        });
      return hd;
    },
  );
  op('luu-tru', 'staff', z.object({ id }), async (db, v) => {
    await rows(
      db,
      `IF EXISTS(SELECT 1 FROM dbo.CUTRU c JOIN dbo.KHACHTHUE k ON c.MaKhach=k.MaKhach
        WHERE c.MaHopDong=@id AND NULLIF(TRIM(k.QueQuan),'') IS NULL)
      THROW 51001,N'Vui lòng bổ sung quê quán cho tất cả người ở trước khi khai báo.',1;
      UPDATE dbo.CUTRU SET DaKhaiBao=1,NgayKhaiBao=COALESCE(NgayKhaiBao,@ngay) WHERE MaHopDong=@id;
      IF @@ROWCOUNT=0 THROW 51001,N'Không có người ở trong hợp đồng.',1;`,
      { ...v, ngay: today() },
    );
  });
}
