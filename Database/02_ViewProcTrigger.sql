USE [Sunhouse];
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER VIEW dbo.vw_Phong AS
SELECT p.*,l.TenLoai,l.DienTich,l.GiaThue,h.MaHopDong,h.MaKhach
FROM dbo.PHONG p JOIN dbo.LOAIPHONG l ON l.MaLoai=p.MaLoai
LEFT JOIN dbo.HOPDONG h ON h.MaPhong=p.MaPhong AND h.TrangThai='HieuLuc';
GO
CREATE OR ALTER VIEW dbo.vw_CongNo AS
SELECT i.*,h.MaPhong,h.MaKhach,p.TenPhong,k.HoTen,
       COALESCE(t.Tong,0) DaThu, i.TongTien-i.TruCoc-COALESCE(t.Tong,0) ConNo,
       CASE WHEN i.TongTien>i.TruCoc+COALESCE(t.Tong,0) AND i.HanThanhToan<d.HomNay
            THEN DATEDIFF(day,i.HanThanhToan,d.HomNay) ELSE 0 END SoNgayQuaHan
FROM dbo.HOADON i
JOIN dbo.HOPDONG h ON h.MaHopDong=i.MaHopDong
JOIN dbo.PHONG p ON p.MaPhong=h.MaPhong
JOIN dbo.KHACHTHUE k ON k.MaKhach=h.MaKhach
LEFT JOIN (SELECT MaHoaDon,SUM(SoTien) Tong FROM dbo.PHIEUTHU GROUP BY MaHoaDon) t ON t.MaHoaDon=i.MaHoaDon
CROSS APPLY (VALUES(CONVERT(date,DATEADD(hour,7,SYSUTCDATETIME())))) d(HomNay);
GO
CREATE OR ALTER VIEW dbo.vw_DoanhThu AS
SELECT YEAR(NgayThu) Nam,MONTH(NgayThu) Thang,COUNT(*) SoPhieu,SUM(SoTien) DoanhThu
FROM dbo.PHIEUTHU GROUP BY YEAR(NgayThu),MONTH(NgayThu);
GO
CREATE OR ALTER VIEW dbo.vw_TieuThu AS
SELECT c.Nam,c.Thang,c.MaPhong,p.TenPhong,d.TenDV,d.DonViTinh,c.ChiSoMoi-c.ChiSoCu TieuThu
FROM dbo.CHISODICHVU c JOIN dbo.DICHVU d ON d.MaDV=c.MaDV JOIN dbo.PHONG p ON p.MaPhong=c.MaPhong;
GO
-- Giá có hiệu lực tại ngày phát hành. Đơn giá đã lập được chụp lại ở từng dòng.
CREATE OR ALTER FUNCTION dbo.fn_GiaDichVu(@Ngay date)
RETURNS TABLE AS RETURN (
    SELECT d.MaDV,d.TenDV,d.DonViTinh,d.CachTinh,g.DonGia,g.NgayApDung
    FROM dbo.DICHVU d
    CROSS APPLY (
        SELECT TOP(1) a.DonGia,a.NgayApDung
        FROM (
            SELECT d.DonGia,d.NgayApDung
            UNION ALL SELECT DonGia,NgayApDung FROM OPENJSON(d.LichSuGia)
                WITH(DonGia decimal(12,0),NgayApDung date)
        ) a WHERE a.NgayApDung<=@Ngay ORDER BY a.NgayApDung DESC
    ) g
);
GO
-- RB7. Kiểm tra cả kỳ trước và kỳ sau, kể cả khi cập nhật nhiều phòng một lượt.
CREATE OR ALTER TRIGGER dbo.tr_ChiSo ON dbo.CHISODICHVU AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.DICHVU d ON i.MaDV=d.MaDV WHERE d.CachTinh<>'TheoChiSo')
        THROW 51007,N'Dịch vụ cố định không được ghi chỉ số.',1;
    IF EXISTS (SELECT 1 FROM (SELECT MaPhong,Nam,Thang FROM inserted UNION SELECT MaPhong,Nam,Thang FROM deleted) i
        JOIN dbo.HOPDONG h ON h.MaPhong=i.MaPhong
        JOIN dbo.HOADON a ON a.MaHopDong=h.MaHopDong AND a.Thang=i.Thang AND a.Nam=i.Nam)
        THROW 51007,N'Kỳ này đã lập hóa đơn, không thể sửa chỉ số.',1;
    IF EXISTS (SELECT 1 FROM dbo.CHISODICHVU c
        JOIN dbo.CHISODICHVU t ON t.MaPhong=c.MaPhong AND t.MaDV=c.MaDV
            AND t.Nam*12+t.Thang+1=c.Nam*12+c.Thang
        JOIN inserted i ON i.MaChiSo IN (t.MaChiSo,c.MaChiSo)
        WHERE c.ChiSoCu<>t.ChiSoMoi AND
            (c.ChiSoCu<>0 OR LOWER(ISNULL(c.GhiChu,N'')) NOT LIKE N'%thay đồng hồ%'))
        THROW 51007,N'Chỉ số không khớp với tháng liền kề (RB7).',1;
END;
GO
-- RB9. Thu tiền và khấu trừ cọc đều được kiểm tra lại khi tổng hóa đơn thay đổi.
CREATE OR ALTER TRIGGER dbo.tr_ChiTiet ON dbo.CHITIETHOADON AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    UPDATE h SET TongTien=ISNULL((SELECT SUM(c.ThanhTien) FROM dbo.CHITIETHOADON c WHERE c.MaHoaDon=h.MaHoaDon),0)
    FROM dbo.HOADON h JOIN (SELECT MaHoaDon FROM inserted UNION SELECT MaHoaDon FROM deleted) a
        ON a.MaHoaDon=h.MaHoaDon;
END;
GO
CREATE OR ALTER TRIGGER dbo.tr_HoaDon ON dbo.HOADON AFTER UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF NOT (UPDATE(TongTien) OR UPDATE(TruCoc)) RETURN;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.vw_CongNo v ON v.MaHoaDon=i.MaHoaDon WHERE v.ConNo<0)
        THROW 51010,N'Tổng thanh toán vượt giá trị hóa đơn (RB10).',1;
    UPDATE h SET TrangThai=CASE WHEN v.ConNo=0 THEN 'DaThu' WHEN v.ConNo=v.TongTien THEN 'ChuaThu' ELSE 'MotPhan' END
    FROM dbo.HOADON h JOIN inserted i ON i.MaHoaDon=h.MaHoaDon
        JOIN dbo.vw_CongNo v ON h.MaHoaDon=v.MaHoaDon;
END;
GO
-- RB10. Kích hoạt lại phép kiểm tra chung trên cả hóa đơn cũ và mới khi sửa phiếu.
CREATE OR ALTER TRIGGER dbo.tr_PhieuThu ON dbo.PHIEUTHU AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    UPDATE h SET TruCoc=h.TruCoc FROM dbo.HOADON h
        JOIN (SELECT MaHoaDon FROM inserted UNION SELECT MaHoaDon FROM deleted) a ON a.MaHoaDon=h.MaHoaDon;
    UPDATE h SET TrangThai=CASE WHEN EXISTS (SELECT 1 FROM dbo.vw_CongNo v WHERE v.MaHopDong=h.MaHopDong AND v.ConNo>0)
        THEN 'KetThucConNo' ELSE 'KetThuc' END
    FROM dbo.HOPDONG h WHERE h.TrangThai IN ('KetThuc','KetThucConNo') AND EXISTS (
        SELECT 1 FROM dbo.HOADON a JOIN (SELECT MaHoaDon FROM inserted UNION SELECT MaHoaDon FROM deleted) x
        ON a.MaHoaDon=x.MaHoaDon WHERE a.MaHopDong=h.MaHopDong);
END;
GO
CREATE OR ALTER TRIGGER dbo.tr_GiuPhong ON dbo.PHIEUDATCOC AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.PHONG p WITH(UPDLOCK) ON p.MaPhong=i.MaPhong
        LEFT JOIN deleted d ON d.MaPhieu=i.MaPhieu
        WHERE i.TrangThai='ConHieuLuc' AND p.TrangThai<>'Trong' AND
            (d.MaPhieu IS NULL OR d.TrangThai<>'ConHieuLuc' OR d.MaPhong<>i.MaPhong))
        THROW 51013,N'Chỉ được đặt cọc cho phòng trống.',1;
    UPDATE p SET TrangThai=CASE WHEN EXISTS(SELECT 1 FROM dbo.PHIEUDATCOC f WHERE f.MaPhong=p.MaPhong
        AND f.TrangThai='ConHieuLuc') THEN 'DaGiu' ELSE 'Trong' END
    FROM dbo.PHONG p JOIN (SELECT MaPhong FROM inserted UNION SELECT MaPhong FROM deleted) x ON p.MaPhong=x.MaPhong
    WHERE p.TrangThai IN ('Trong','DaGiu');
END;
GO
CREATE OR ALTER TRIGGER dbo.tr_HopDong ON dbo.HOPDONG AFTER INSERT,UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN deleted d ON i.MaHopDong=d.MaHopDong
        WHERE i.MaPhong<>d.MaPhong OR i.MaKhach<>d.MaKhach OR ISNULL(i.MaPhieu,0)<>ISNULL(d.MaPhieu,0))
        THROW 51013,N'Không thể chuyển hợp đồng đã lập sang phòng, khách hoặc phiếu cọc khác.',1;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.PHONG p WITH(UPDLOCK) ON p.MaPhong=i.MaPhong
        LEFT JOIN deleted d ON i.MaHopDong=d.MaHopDong
        LEFT JOIN dbo.PHIEUDATCOC f ON f.MaPhieu=i.MaPhieu AND f.MaPhong=i.MaPhong AND f.MaKhach=i.MaKhach
            AND f.TrangThai='ConHieuLuc' AND i.NgayLap BETWEEN f.NgayDat AND f.NgayHetHan AND f.SoTien=i.TienCoc
        WHERE i.TrangThai='HieuLuc' AND ISNULL(d.TrangThai,'')<>'HieuLuc'
            AND NOT ((p.TrangThai='Trong' AND i.MaPhieu IS NULL) OR (p.TrangThai='DaGiu' AND f.MaPhieu IS NOT NULL)))
        THROW 51013,N'Phòng không trống hoặc phiếu giữ phòng không khớp với khách, hạn hay số tiền (RB13).',1;
    UPDATE f SET TrangThai='DaDung' FROM dbo.PHIEUDATCOC f JOIN inserted i ON i.MaPhieu=f.MaPhieu
        WHERE i.TrangThai='HieuLuc' AND f.TrangThai='ConHieuLuc';
    UPDATE p SET TrangThai='DaThue' FROM dbo.PHONG p JOIN inserted i ON p.MaPhong=i.MaPhong WHERE i.TrangThai='HieuLuc';
    UPDATE p SET TrangThai='Trong' FROM dbo.PHONG p JOIN deleted d ON p.MaPhong=d.MaPhong
        JOIN inserted i ON d.MaHopDong=i.MaHopDong WHERE d.TrangThai='HieuLuc' AND i.TrangThai<>'HieuLuc';
END;
GO
CREATE OR ALTER TRIGGER dbo.tr_BienBan ON dbo.BIENBANTHANHLY AFTER INSERT,UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.HOPDONG h ON h.MaHopDong=i.MaHopDong
        WHERE i.NgayTra<h.NgayBatDau OR i.TienCocHoan<>h.TienCoc-i.ChiPhiKhauTru-i.CongNoConLai)
        THROW 51011,N'Sai ngày trả hoặc số tiền quyết toán (RB11).',1;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_HetHanDatCoc @Ngay date AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.PHIEUDATCOC SET TrangThai='HetHan' WHERE TrangThai='ConHieuLuc' AND NgayHetHan<@Ngay;
END;
GO
-- Cùng một nguồn tính cho xem trước, phát hành và hóa đơn cuối kỳ.
CREATE OR ALTER FUNCTION dbo.fn_DongHoaDon(@Ky date,@Ngay date,@CuoiKy bit)
RETURNS TABLE AS RETURN (
    SELECT h.MaHopDong, h.MaPhong, CAST(NULL AS int) MaDV, N'Tiền phòng' NoiDung, 1 SoLuong,h.GiaThue DonGia
    FROM dbo.HOPDONG h WHERE @CuoiKy=0
    UNION ALL
    SELECT h.MaHopDong,h.MaPhong,g.MaDV,CONCAT(g.TenDV,N' (',g.DonViTinh,N')'),
        CASE WHEN g.CachTinh='CoDinh' THEN 1 ELSE c.ChiSoMoi-c.ChiSoCu END,g.DonGia
    FROM dbo.HOPDONG h CROSS JOIN dbo.fn_GiaDichVu(@Ngay) g
    LEFT JOIN dbo.CHISODICHVU c ON c.MaPhong=h.MaPhong AND c.MaDV=g.MaDV
        AND c.Thang=MONTH(@Ky) AND c.Nam=YEAR(@Ky)
    WHERE @CuoiKy=0 OR g.CachTinh='TheoChiSo'
);
GO
CREATE OR ALTER PROCEDURE dbo.usp_LapHoaDon
    @HD int,@Ky date,@Ngay date,@ND int,@CuoiKy bit=0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;
    DECLARE @Phong int,@Ma int;
    SELECT @Phong=MaPhong FROM dbo.HOPDONG WITH(UPDLOCK,HOLDLOCK)
        WHERE MaHopDong=@HD AND TrangThai='HieuLuc' AND NgayBatDau<=EOMONTH(@Ky)
        AND (@CuoiKy=1 OR NgayKetThuc IS NULL OR NgayKetThuc>=DATEFROMPARTS(YEAR(@Ky),MONTH(@Ky),1));
    IF @Phong IS NULL THROW 51008,N'Hợp đồng không có hiệu lực trong kỳ này.',1;
    IF EXISTS(SELECT 1 FROM dbo.HOADON i JOIN dbo.HOPDONG h ON h.MaHopDong=i.MaHopDong
       WHERE h.MaPhong=@Phong AND i.Nam=YEAR(@Ky) AND i.Thang=MONTH(@Ky))
        THROW 51008,N'Phòng đã có hóa đơn tháng này (RB8).',1;
    SELECT MaDV,NoiDung,SoLuong,DonGia INTO #Dong FROM dbo.fn_DongHoaDon(@Ky,@Ngay,@CuoiKy) WHERE MaHopDong=@HD;
    IF EXISTS(SELECT 1 FROM #Dong WHERE SoLuong IS NULL) OR
       (SELECT COUNT(*) FROM #Dong a JOIN dbo.DICHVU d ON d.MaDV=a.MaDV WHERE d.CachTinh='TheoChiSo')<>2
        THROW 51007,N'Chưa đủ chỉ số hoặc đơn giá điện nước.',1;
    INSERT dbo.HOADON(MaHopDong,Thang,Nam,NgayLap,HanThanhToan,MaND)
    VALUES(@HD,MONTH(@Ky),YEAR(@Ky),@Ngay,CASE WHEN @CuoiKy=1 THEN @Ngay ELSE DATEADD(day,10,EOMONTH(@Ky)) END,@ND);
    SET @Ma=SCOPE_IDENTITY();
    INSERT dbo.CHITIETHOADON(MaHoaDon,MaDV,NoiDung,SoLuong,DonGia)
        SELECT @Ma,MaDV,NoiDung,SoLuong,DonGia FROM #Dong ORDER BY MaDV;
    COMMIT;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_ThuTien
    @Ma int,@ND int,@Ngay date,@Tien decimal(12,0),@HT nvarchar(15),@GhiChu nvarchar(200)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;
    DECLARE @Tong decimal(12,0),@Phieu int;
    SELECT @Tong=TongTien-TruCoc FROM dbo.HOADON WITH(UPDLOCK,HOLDLOCK)
        WHERE MaHoaDon=@Ma AND NgayLap<=@Ngay;
    IF @Tong IS NULL THROW 51010,N'Hóa đơn không tồn tại hoặc ngày thu trước ngày lập.',1;
    IF @Tien<=0 OR @Tien+ISNULL((SELECT SUM(SoTien) FROM dbo.PHIEUTHU WHERE MaHoaDon=@Ma),0)>@Tong
        THROW 51010,N'Số tiền phải dương và không vượt số còn nợ (RB10).',1;
    INSERT dbo.PHIEUTHU(MaHoaDon,MaND,NgayThu,SoTien,HinhThuc,GhiChu) VALUES(@Ma,@ND,@Ngay,@Tien,@HT,@GhiChu);
    SET @Phieu=SCOPE_IDENTITY();
    COMMIT;
    SELECT @Phieu id;
END;
GO
-- Gọi sau khi chốt chỉ số và hóa đơn cuối. Ưu tiên hư hỏng, rồi trừ nợ cũ nhất trước.
CREATE OR ALTER PROCEDURE dbo.usp_ThanhLy
    @HD int,@ND int,@Ngay date,@Phi decimal(12,0),@LyDo nvarchar(300)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;
    DECLARE @Coc decimal(12,0),@No decimal(12,0),@Hoan decimal(12,0),@Cuoi int;
    SELECT @Coc=TienCoc FROM dbo.HOPDONG WITH(UPDLOCK,HOLDLOCK)
        WHERE MaHopDong=@HD AND TrangThai='HieuLuc' AND NgayBatDau<=@Ngay;
    SELECT @Cuoi=MaHoaDon FROM dbo.HOADON WHERE MaHopDong=@HD AND Nam=YEAR(@Ngay) AND Thang=MONTH(@Ngay);
    IF @Coc IS NULL OR @Cuoi IS NULL THROW 51011,N'Kiểm tra lại hợp đồng, ngày trả và hóa đơn cuối.',1;
    SELECT @No=SUM(ConNo) FROM dbo.vw_CongNo WHERE MaHopDong=@HD;
    SET @Hoan=@Coc-@No-@Phi;
    INSERT dbo.BIENBANTHANHLY(MaHopDong,MaND,NgayTra,ChiPhiKhauTru,CongNoConLai,TienCocHoan,LyDoKhauTru)
        VALUES(@HD,@ND,@Ngay,@Phi,@No,@Hoan,@LyDo);
    IF @Phi>@Coc
        INSERT dbo.CHITIETHOADON(MaHoaDon,NoiDung,SoLuong,DonGia) VALUES(@Cuoi,N'Hư hỏng vượt cọc',1,@Phi-@Coc);
    ELSE
    BEGIN
        ;WITH No AS (
            SELECT MaHoaDon,ConNo,SUM(ConNo) OVER(ORDER BY Nam,Thang ROWS UNBOUNDED PRECEDING)-ConNo NoTruoc
            FROM dbo.vw_CongNo WHERE MaHopDong=@HD AND ConNo>0
        )
        UPDATE i SET TruCoc=CASE WHEN n.NoTruoc+n.ConNo<=@Coc-@Phi THEN n.ConNo ELSE @Coc-@Phi-n.NoTruoc END
        FROM dbo.HOADON i JOIN No n ON i.MaHoaDon=n.MaHoaDon WHERE n.NoTruoc<@Coc-@Phi;
    END;
    UPDATE dbo.CUTRU SET NgayRa=@Ngay WHERE MaHopDong=@HD AND NgayRa IS NULL;
    UPDATE dbo.HOPDONG SET TrangThai=CASE WHEN @Hoan<0 THEN 'KetThucConNo' ELSE 'KetThuc' END,NgayKetThuc=@Ngay
        WHERE MaHopDong=@HD;
    COMMIT;
    SELECT @No congNo,@Hoan cocHoan,@Phi khauTru;
END;
GO
