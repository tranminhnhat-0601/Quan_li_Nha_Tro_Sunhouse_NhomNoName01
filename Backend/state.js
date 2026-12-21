import { request, today } from './db.js';

export const approvalLimit = 500000;

// Lọc ở SQL trước khi trả JSON. Khách chỉ nhận hồ sơ tối thiểu, không nhận CCCD,
// thông tin phân công nội bộ, tài khoản khác hay dữ liệu từ hợp đồng khác.
export async function state(db, user) {
  const guest = user.vaiTro === 'KhachThue',
    owner = user.vaiTro === 'ChuTro';
  const k = guest ? user.khachId : null;
  const main = guest
    ? `
    SELECT MaPhong id,TenPhong ten FROM dbo.PHONG p WHERE EXISTS(
        SELECT 1 FROM dbo.HOPDONG h WHERE h.MaKhach=@k AND h.MaPhong=p.MaPhong);
    SELECT MaKhach id, HoTen hoTen FROM dbo.KHACHTHUE WHERE MaKhach=@k;
    SELECT MaYC id,MaPhong phongId,MaKhach khachId,MoTa moTa,TrangThai trangThai,
        CONVERT(varchar(16),NgayGui,126) ngayGui FROM dbo.YEUCAUSUACHUA WHERE MaKhach=@k;`
    : `SELECT MaPhong id,TenPhong ten,Tang tang,MaLoai loaiId,
      CASE TrangThai WHEN 'NgungSuDung' THEN 'NgungSD' ELSE TrangThai END trangThai,ISNULL(GhiChu,'') ghiChu
      FROM dbo.PHONG ORDER BY Tang,TenPhong;
    SELECT MaKhach id,HoTen hoTen,SoCCCD cccd,ISNULL(SoDienThoai,'') sdt,ISNULL(QueQuan,'') queQuan,
      CONVERT(varchar(10),NgaySinh,23) ngaySinh,GioiTinh gioiTinh FROM dbo.KHACHTHUE ORDER BY MaKhach;
    SELECT MaYC id,MaPhong phongId,MaKhach khachId,MoTa moTa,TrangThai trangThai,
      CONVERT(varchar(16),NgayGui,126) ngayGui,CASE MucDo WHEN 'Khan' THEN N'Khẩn' ELSE N'Thường' END mucDo,
      NguoiSua nguoiSua,ChiPhi chiPhi,GhiChu ghiChu,DaDuyet daDuyet,LichSu lichSu,
      CONVERT(varchar(10),NgayHoanThanh,23) ngayHoanThanh FROM dbo.YEUCAUSUACHUA;`;
  const shared = `
    SELECT MaHopDong id,MaPhong phongId,MaKhach khachId,MaPhieu phieuCocId,
      CONVERT(varchar(10),NgayBatDau,23) ngayBD,CONVERT(varchar(10),NgayKetThuc,23) ngayKT,
      GiaThue gia,TienCoc coc,TrangThai trangThai FROM dbo.HOPDONG
      WHERE @k IS NULL OR MaKhach=@k ORDER BY MaHopDong;
    SELECT CONCAT('HD-',MaHoaDon) id,MaHopDong hopDongId,
      CONVERT(varchar(7),DATEFROMPARTS(Nam,Thang,1),23) thang,TongTien tong,
      CONVERT(varchar(10),HanThanhToan,23) han,CONVERT(varchar(10),NgayLap,23) ngayLap,
      DaThu daThu,TruCoc truCoc,ConNo conNo,SoNgayQuaHan quaHan,TrangThai trangThai
      FROM dbo.vw_CongNo WHERE @k IS NULL OR MaKhach=@k ORDER BY MaHoaDon;
    SELECT CONCAT('HD-',c.MaHoaDon) hoaDonId,c.NoiDung ten,c.SoLuong sl,c.DonGia dg,c.ThanhTien tien
      FROM dbo.CHITIETHOADON c JOIN dbo.HOADON i ON c.MaHoaDon=i.MaHoaDon
      JOIN dbo.HOPDONG h ON h.MaHopDong=i.MaHopDong WHERE @k IS NULL OR h.MaKhach=@k ORDER BY c.MaCT;`;
  const staff = `
    SELECT MaLoai id,TenLoai ten,GiaThue gia,DienTich dienTich,MoTa moTa FROM dbo.LOAIPHONG ORDER BY MaLoai;
    SELECT d.MaDV id,d.TenDV ten,d.DonViTinh donVi,d.CachTinh cachTinh,d.DonGia gia,
      CONVERT(varchar(10),d.NgayApDung,23) ngay,ISNULL(g.DonGia,0) hienTai FROM dbo.DICHVU d
      LEFT JOIN dbo.fn_GiaDichVu(@now) g ON d.MaDV=g.MaDV ORDER BY d.MaDV;
    SELECT MaPhieu id,MaPhong phongId,MaKhach khachId,SoTien soTien,
      CONVERT(varchar(10),NgayDat,23) ngayCoc,CONVERT(varchar(10),NgayHetHan,23) hetHan,
      CASE TrangThai WHEN 'ConHieuLuc' THEN 'ConGiu' ELSE TrangThai END trangThai FROM dbo.PHIEUDATCOC ORDER BY MaPhieu DESC;
    SELECT MaHopDong hopDongId,MaKhach khachId,CONVERT(varchar(10),NgayVao,23) ngayVao,
      CONVERT(varchar(10),NgayKhaiBao,23) ngayKhaiBao FROM dbo.CUTRU;
    SELECT c.MaPhong phongId,CASE d.TenDV WHEN N'Điện' THEN 'dien' ELSE 'nuoc' END loai,
      CONVERT(varchar(7),DATEFROMPARTS(Nam,Thang,1),23) thang,ChiSoCu cu,ChiSoMoi moi,GhiChu ghiChu
      FROM dbo.CHISODICHVU c JOIN dbo.DICHVU d ON c.MaDV=d.MaDV;
    SELECT MaPhieuThu id,CONCAT('HD-',MaHoaDon) hoaDonId,CONVERT(varchar(10),NgayThu,23) ngay,SoTien soTien,
      CASE HinhThuc WHEN 'TienMat' THEN N'Tiền mặt' ELSE N'Chuyển khoản' END hinhThuc,GhiChu ghiChu FROM dbo.PHIEUTHU ORDER BY MaPhieuThu;
    SELECT MaBB id,MaHopDong hopDongId,CONVERT(varchar(10),NgayTra,23) ngayTra,ChiPhiKhauTru khauTru,
      CongNoConLai congNo,TienCocHoan cocHoan,LyDoKhauTru lyDo FROM dbo.BIENBANTHANHLY ORDER BY MaBB;`;
  const accounts = `SELECT MaND id,TenDangNhap tk,HoTen ten,VaiTro vaiTro,MaKhach khachId,
    SoDienThoai sdt,TrangThai trangThai FROM dbo.NGUOIDUNG ORDER BY MaND;`;
  const data = await request(db, { k, now: today() }).query(
    main + shared + (guest ? '' : staff) + (owner ? accounts : ''),
  );
  const [
    phong,
    khach,
    yeucau,
    hopdong,
    hoadon,
    lines,
    loai,
    dichvu,
    phieucoc,
    cutru,
    chiso,
    phieuthu,
    bienban,
    users,
  ] = data.recordsets;
  const bills = new Map(hoadon.map((i) => [i.id, i]));
  for (const i of hoadon) i.lines = [];
  for (const { hoaDonId, ...line } of lines) bills.get(hoaDonId)?.lines.push(line);
  const result = { session: user, phong, khach, yeucau, hopdong, hoadon };
  if (guest) return result;
  for (const y of yeucau) y.lichSu = JSON.parse(y.lichSu);
  const people = new Map(khach.map((k) => [k.id, k]));
  for (const h of hopdong) {
    h.nguoiO = cutru
      .filter((c) => c.hopDongId === h.id)
      .map((c) => ({ ...people.get(c.khachId), ...c, daiDien: c.khachId === h.khachId }))
      .sort((a, b) => Number(b.daiDien) - Number(a.daiDien));
  }
  const price = (name) => dichvu.find((d) => d.ten === name)?.hienTai || 0;
  return {
    ...result,
    loai,
    dichvu,
    phieucoc,
    chiso,
    phieuthu,
    bienban,
    users,
    dv: { dien: price('Điện'), nuoc: price('Nước') },
    meta: { mucDuyet: approvalLimit },
  };
}
