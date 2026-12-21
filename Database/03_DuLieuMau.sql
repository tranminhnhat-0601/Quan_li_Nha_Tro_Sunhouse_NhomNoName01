USE [Sunhouse];
GO
-- Toàn bộ hồ sơ là hư cấu. Tính kỳ theo giờ Việt Nam, chỉ nạp trên bộ bảng trống.
-- Một số trình sqlcmd mở phiên với QUOTED_IDENTIFIER OFF.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF EXISTS(SELECT 1 FROM dbo.LOAIPHONG) OR EXISTS(SELECT 1 FROM dbo.NGUOIDUNG)
   OR EXISTS(SELECT 1 FROM dbo.KHACHTHUE) OR EXISTS(SELECT 1 FROM dbo.DICHVU)
BEGIN
    PRINT N'Đã có dữ liệu. Bỏ qua, không đặt lại mật khẩu hay dữ liệu.';
    RETURN;
END;
BEGIN TRAN;
DECLARE @now datetime=DATEADD(hour,7,GETUTCDATE()),@today date,@m date;
SET @today=CONVERT(date,@now);
SET @m=DATEFROMPARTS(YEAR(@today),MONTH(@today),1);
INSERT dbo.LOAIPHONG(TenLoai,DienTich,GiaThue,MoTa) VALUES
(N'Phòng đơn',20,2500000,N'Phòng khép kín'),
(N'Gác lửng',25,3000000,N'Có gác và bếp riêng'),
(N'Ban công',28,3500000,N'Cửa hướng sân, có ban công');
INSERT dbo.PHONG(TenPhong,Tang,MaLoai,TrangThai,GhiChu)
SELECT CONCAT('P',t.n,'0',s.n),t.n,l.MaLoai,CASE WHEN t.n=2 AND s.n=5 THEN 'NgungSuDung' ELSE 'Trong' END,
       CASE WHEN t.n=2 AND s.n=5 THEN N'Đang chống thấm' END
FROM (VALUES(1),(2),(3)) t(n) CROSS JOIN (VALUES(1),(2),(3),(4),(5),(6)) s(n)
JOIN dbo.LOAIPHONG l ON l.GiaThue=2500000+(s.n%3)*500000 ORDER BY t.n,s.n;
INSERT dbo.DICHVU(TenDV,DonViTinh,DonGia,CachTinh,NgayApDung) VALUES
(N'Điện',N'kWh',3500,'TheoChiSo','20200101'),(N'Nước',N'm³',20000,'TheoChiSo','20200101'),
(N'Rác',N'phòng/tháng',30000,'CoDinh','20200101'),(N'Internet',N'phòng/tháng',70000,'CoDinh','20200101');
DECLARE @kh TABLE (n int, ten nvarchar(100), phong varchar(4), que nvarchar(100));
INSERT @kh VALUES
(1,N'Trần Văn C','P102',N'Long An'),(2,N'Lê Văn D','P103',N'Tiền Giang'),(3,N'Nguyễn Thị M','P105',N'Bến Tre'),
(4,N'Phạm Thị E','P201',N'Đồng Nai'),(5,N'Hoàng Văn N','P202',N'Bình Định'),(6,N'Đặng Thị Q','P204',N'Nghệ An'),
(7,N'Bùi Văn H','P206',N'Cần Thơ'),(8,N'Đỗ Văn K','P301',N'Quảng Ngãi'),(9,N'Ngô Thị L','P303',N'Long An'),
(10,N'Vũ Văn P','P304',N'Tiền Giang'),(11,N'Lý Thị R','P306',N'Bến Tre'),(12,N'Nguyễn Văn A','P104',N'Long An'),
(13,N'Phan Thị B','P302',N'Tiền Giang'),(14,N'Lê Minh An','P101',N'Cà Mau'),(15,N'Ngô Minh Hạ',NULL,N'Đà Nẵng'),
(16,N'Võ Thị Thu',NULL,N'Huế');
INSERT dbo.KHACHTHUE(HoTen,NgaySinh,GioiTinh,SoCCCD,SoDienThoai,QueQuan)
SELECT ten,DATEFROMPARTS(1994+n%9,n%12+1,n+1),CASE WHEN n IN(3,4,6,9,10,11,13,15,16) THEN N'Nữ' ELSE N'Nam' END,
    CASE n WHEN 12 THEN '079203004455' WHEN 13 THEN '079204009988' ELSE CONCAT('0000000000',RIGHT('0'+CAST(n AS varchar(2)),2)) END,
    CONCAT('00010000',RIGHT('0'+CAST(n AS varchar(2)),2)),que FROM @kh ORDER BY n;
DECLARE @kh102 int=(SELECT MaKhach FROM dbo.KHACHTHUE WHERE HoTen=N'Trần Văn C');
INSERT dbo.NGUOIDUNG(HoTen,TenDangNhap,MatKhau,VaiTro,MaKhach) VALUES
(N'Anh Hùng','chutro','scrypt$9ca57546d86c5177a17fdecdf77d39e6$f253f13bd227f34c055290221b50f8af3b711dc2c5fe3081eb8f026be2dba20f249bd370408a02db7aa9697f07b972187d4c725266e7449d4b8760577c29a79e','ChuTro',NULL),
(N'Chị Lan','quanly01','scrypt$65b9cc3b7c22d4f4d07c250538504877$5a3311042725b5a8c47ef78a466a2d785eab819f6e4b475b5b4e4278874dbe7f3dc99365961b08c6f0c79122ae54812885388b7b6043748e31429c7e59540788','QuanLy',NULL),
(N'Trần Văn C','khach102','scrypt$f455cc6ee96017e68fac799ac202f13d$834a6eb02bbccd898af0e90eb810b850f42449b199b86aaea68faa2a58233e86bc8afbb7824aa25929582ee4f4db6e544b4dc14f31a8ef033e916ebaa55950be','KhachThue',@kh102);
DECLARE @nd int=(SELECT MaND FROM dbo.NGUOIDUNG WHERE TenDangNhap='quanly01');
-- Hai phòng đang giữ và một phiếu đã quy đổi cho P102.
INSERT dbo.PHIEUDATCOC(MaPhong,MaKhach,NgayDat,SoTien,NgayHetHan)
SELECT p.MaPhong,k.MaKhach,CASE WHEN t.n=1 THEN DATEADD(month,-7,@m) ELSE @today END,p.GiaThue,
    CASE WHEN t.n=1 THEN DATEADD(month,-6,@m) ELSE DATEADD(day,CASE t.n WHEN 12 THEN 10 ELSE 6 END,@today) END
FROM @kh t JOIN dbo.KHACHTHUE k ON k.HoTen=t.ten JOIN dbo.vw_Phong p ON p.TenPhong=t.phong WHERE t.n IN(1,12,13);
INSERT dbo.HOPDONG(MaPhong,MaKhach,MaPhieu,NgayLap,NgayBatDau,NgayKetThuc,GiaThue,TienCoc)
SELECT p.MaPhong,k.MaKhach,f.MaPhieu,b.bd,b.bd,DATEADD(day,-1,DATEADD(year,1,b.bd)),p.GiaThue,p.GiaThue
FROM @kh t JOIN dbo.KHACHTHUE k ON k.HoTen=t.ten JOIN dbo.vw_Phong p ON p.TenPhong=t.phong
LEFT JOIN dbo.PHIEUDATCOC f ON f.MaPhong=p.MaPhong
CROSS APPLY(VALUES(DATEADD(month,CASE WHEN t.n=14 THEN -8 ELSE -6 END,@m))) b(bd)
WHERE t.n<=11 OR t.n=14 ORDER BY t.n;
INSERT dbo.CUTRU(MaHopDong,MaKhach,NgayVao,DaKhaiBao,NgayKhaiBao)
    SELECT MaHopDong,MaKhach,NgayBatDau,1,NgayBatDau FROM dbo.HOPDONG;
INSERT dbo.CUTRU(MaHopDong,MaKhach,NgayVao)
    SELECT h.MaHopDong,k.MaKhach,h.NgayBatDau FROM dbo.HOPDONG h CROSS JOIN dbo.KHACHTHUE k
    WHERE h.MaKhach=@kh102 AND k.HoTen=N'Ngô Minh Hạ';
DECLARE @old int=(SELECT MaHopDong FROM dbo.vw_Phong WHERE TenPhong='P101');
-- 6 tháng gần nhất và một ví dụ lịch sử P101 đúng theo biểu mẫu trong báo cáo.
;WITH Ky AS (
    SELECT p.MaPhong,p.TenPhong,s.n,DATEADD(month,s.n,@m) ky,
        CASE p.TenPhong WHEN 'P101' THEN 92 ELSE 72+(p.MaPhong*7+s.n+6)%42 END d,
        CASE p.TenPhong WHEN 'P101' THEN 8 ELSE 5+(p.MaPhong+s.n+6)%5 END w
    FROM dbo.vw_Phong p CROSS JOIN (VALUES(-8),(-6),(-5),(-4),(-3),(-2),(-1)) s(n)
    WHERE p.MaHopDong IS NOT NULL AND ((p.TenPhong='P101' AND s.n=-8) OR (p.TenPhong<>'P101' AND s.n<>-8))
), So AS (
    SELECT k.*,dv.MaDV,CASE dv.TenDV WHEN N'Điện' THEN d ELSE w END luong,
    CASE WHEN TenPhong='P101' THEN CASE dv.TenDV WHEN N'Điện' THEN 1250 ELSE 310 END
         WHEN dv.TenDV=N'Điện' THEN 700+MaPhong*11 ELSE 120+MaPhong*5 END goc
    FROM Ky k CROSS JOIN dbo.DICHVU dv WHERE dv.CachTinh='TheoChiSo'
), Chot AS (
    SELECT *,goc+SUM(luong) OVER(PARTITION BY MaPhong,MaDV ORDER BY ky) moi FROM So
)
INSERT dbo.CHISODICHVU(MaPhong,MaDV,Thang,Nam,ChiSoCu,ChiSoMoi,NgayGhi,MaND)
    SELECT MaPhong,MaDV,MONTH(ky),YEAR(ky),moi-luong,moi,EOMONTH(ky),@nd FROM Chot;
DECLARE @hd int,@ky date,@lap date;
DECLARE ds CURSOR LOCAL FAST_FORWARD FOR
    SELECT DISTINCT h.MaHopDong,DATEFROMPARTS(c.Nam,c.Thang,1) FROM dbo.HOPDONG h
    JOIN dbo.CHISODICHVU c ON c.MaPhong=h.MaPhong ORDER BY 2,1;
OPEN ds;
FETCH NEXT FROM ds INTO @hd,@ky;
WHILE @@FETCH_STATUS=0
BEGIN
    SET @lap=DATEADD(month,1,@ky);
    EXEC dbo.usp_LapHoaDon @hd,@ky,@lap,@nd;
    FETCH NEXT FROM ds INTO @hd,@ky;
END;
CLOSE ds;
DEALLOCATE ds;
INSERT dbo.PHIEUTHU(MaHoaDon,MaND,NgayThu,SoTien,HinhThuc,GhiChu)
SELECT i.MaHoaDon,@nd,i.NgayLap,CASE WHEN i.NgayLap=@m AND t.n IN (1,7) THEN FLOOR(i.TongTien/2) ELSE i.TongTien END,
    CASE WHEN t.n%2=0 THEN 'ChuyenKhoan' ELSE 'TienMat' END,
    CASE WHEN i.NgayLap=@m AND t.n IN (1,7) THEN N'Trả một phần' END
FROM dbo.vw_CongNo i JOIN @kh t ON i.TenPhong=t.phong
WHERE NOT (i.NgayLap=@m AND t.n IN (4,10)) AND NOT (i.NgayLap=DATEADD(month,-1,@m) AND t.n=10);
DECLARE @tra date=DATEADD(month,-7,@m);
-- Hóa đơn cuối chỉ chốt điện nước, bằng 0 do phòng đã bàn giao.
INSERT dbo.CHISODICHVU(MaPhong,MaDV,Thang,Nam,ChiSoCu,ChiSoMoi,NgayGhi,MaND)
    SELECT c.MaPhong,c.MaDV,MONTH(@tra),YEAR(@tra),c.ChiSoMoi,c.ChiSoMoi,@tra,@nd
    FROM dbo.CHISODICHVU c JOIN dbo.HOPDONG h ON c.MaPhong=h.MaPhong WHERE h.MaHopDong=@old;
EXEC dbo.usp_LapHoaDon @old,@tra,@tra,@nd,1;
EXEC dbo.usp_ThanhLy @old,@nd,@tra,150000,N'Thay khóa cửa (150.000 đồng)';
INSERT dbo.YEUCAUSUACHUA(MaPhong,MaKhach,MaND,NgayGui,MoTa,MucDo,TrangThai,NguoiSua,NgayHoanThanh,ChiPhi,GhiChu)
    SELECT MaPhong,MaKhach,CASE WHEN TenPhong='P102' THEN NULL ELSE @nd END,DATEADD(day,-soNgay,@now),mt,md,tt,ns,
        CASE WHEN tt='HoanThanh' THEN DATEADD(day,-12,@today) END,cp,gc
    FROM dbo.vw_Phong p JOIN (VALUES
      ('P301',14,N'Bóng đèn nhà tắm cháy','Thuong','HoanThanh',N'Anh Tâm',40000,N'Đã thay bóng'),
      ('P204',2,N'Máy lạnh không mát','Khan','ChoDuyet',N'Thợ điện lạnh',800000,N'Nạp gas và vệ sinh'),
      ('P102',0,N'Vòi nước bồn rửa bị rỉ','Thuong','Moi',NULL,NULL,NULL)
    ) a(ph,soNgay,mt,md,tt,ns,cp,gc) ON p.TenPhong=a.ph;
COMMIT;
GO
