-- Sunhouse • SQL Server 2019+ • Chạy bằng SSMS hoặc npm run db:init
-- Chỉ tạo CSDL mới hoặc tạo bảng trong CSDL rỗng. Không xoá dữ liệu khi chạy lại.
USE [master];
GO
IF DB_ID(N'Sunhouse') IS NULL EXEC(N'CREATE DATABASE [Sunhouse] COLLATE Vietnamese_CI_AS');
GO
USE [Sunhouse];
GO
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;

IF OBJECT_ID('dbo.LOAIPHONG','U') IS NOT NULL
BEGIN
    PRINT N'Đã có bảng Sunhouse. Bỏ qua bước tạo bảng.';
    RETURN;
END;
BEGIN TRAN;
CREATE TABLE dbo.LOAIPHONG (
    MaLoai int IDENTITY PRIMARY KEY,
    TenLoai nvarchar(50) NOT NULL UNIQUE,
    DienTich decimal(5,1) NOT NULL CHECK (DienTich > 0),
    GiaThue decimal(12,0) NOT NULL CHECK (GiaThue > 0),
    MoTa nvarchar(200) NULL
);
CREATE TABLE dbo.PHONG (
    MaPhong int IDENTITY PRIMARY KEY,
    TenPhong nvarchar(20) NOT NULL UNIQUE,
    Tang tinyint NOT NULL CHECK (Tang>0),
    MaLoai int NOT NULL REFERENCES dbo.LOAIPHONG,
    TrangThai nvarchar(15) NOT NULL DEFAULT 'Trong'
        CHECK (TrangThai IN ('Trong','DaGiu','DaThue','NgungSuDung')),
    GhiChu nvarchar(200) NULL
);
CREATE TABLE dbo.KHACHTHUE (
    MaKhach int IDENTITY PRIMARY KEY,
    HoTen nvarchar(100) NOT NULL,
    NgaySinh date NULL,
    GioiTinh nvarchar(4) NULL CHECK (GioiTinh IN (N'Nam',N'Nữ',N'Khác')),
    SoCCCD varchar(12) NOT NULL UNIQUE,
    SoDienThoai varchar(15) NULL,
    QueQuan nvarchar(100) NULL,
    CONSTRAINT CK_Khach_CCCD CHECK (DATALENGTH(SoCCCD)=12 AND SoCCCD COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^0-9]%')
);
CREATE TABLE dbo.NGUOIDUNG (
    MaND int IDENTITY PRIMARY KEY,
    HoTen nvarchar(100) NOT NULL,
    TenDangNhap varchar(50) NOT NULL UNIQUE,
    MatKhau varchar(255) NOT NULL,
    VaiTro nvarchar(15) NOT NULL CHECK (VaiTro IN ('ChuTro','QuanLy','KhachThue')),
    SoDienThoai varchar(15) NULL,
    TrangThai nvarchar(10) NOT NULL DEFAULT 'HoatDong' CHECK (TrangThai IN ('HoatDong','Khoa')),
    MaKhach int NULL REFERENCES dbo.KHACHTHUE,
    CONSTRAINT CK_ND_RB12 CHECK ((VaiTro='KhachThue' AND MaKhach IS NOT NULL) OR
        (VaiTro<>'KhachThue' AND MaKhach IS NULL))
);
CREATE TABLE dbo.DICHVU (
    MaDV int IDENTITY PRIMARY KEY,
    TenDV nvarchar(50) NOT NULL UNIQUE,
    DonViTinh nvarchar(15) NOT NULL,
    DonGia decimal(12,0) NOT NULL CHECK (DonGia>0),
    CachTinh nvarchar(10) NOT NULL CHECK (CachTinh IN ('TheoChiSo','CoDinh')),
    NgayApDung date NOT NULL,
    LichSuGia nvarchar(max) NOT NULL DEFAULT '[]' CHECK (ISJSON(LichSuGia)=1),
    CHECK (CachTinh='CoDinh' OR TenDV IN (N'Điện',N'Nước'))
);
CREATE TABLE dbo.PHIEUDATCOC (
    MaPhieu int IDENTITY PRIMARY KEY,
    MaPhong int NOT NULL REFERENCES dbo.PHONG,
    MaKhach int NOT NULL REFERENCES dbo.KHACHTHUE,
    NgayDat date NOT NULL,
    SoTien decimal(12,0) NOT NULL CHECK (SoTien>0),
    NgayHetHan date NOT NULL,
    TrangThai nvarchar(12) NOT NULL DEFAULT 'ConHieuLuc'
        CHECK (TrangThai IN ('ConHieuLuc','DaDung','HetHan','Huy')),
    CHECK (NgayHetHan>=NgayDat)
);
CREATE UNIQUE INDEX UX_GiuPhong ON dbo.PHIEUDATCOC(MaPhong) WHERE TrangThai='ConHieuLuc';
CREATE TABLE dbo.HOPDONG (
    MaHopDong int IDENTITY PRIMARY KEY,
    MaPhong int NOT NULL REFERENCES dbo.PHONG,
    MaKhach int NOT NULL REFERENCES dbo.KHACHTHUE,
    MaPhieu int NULL REFERENCES dbo.PHIEUDATCOC,
    NgayLap date NOT NULL,
    NgayBatDau date NOT NULL,
    NgayKetThuc date NULL,
    GiaThue decimal(12,0) NOT NULL CHECK (GiaThue>0),
    TienCoc decimal(12,0) NOT NULL CHECK (TienCoc>=0),
    TrangThai nvarchar(15) NOT NULL DEFAULT 'HieuLuc'
        CHECK (TrangThai IN ('HieuLuc','KetThuc','KetThucConNo','Huy')),
    CHECK (NgayKetThuc>=NgayBatDau)
);
CREATE UNIQUE INDEX UX_HD_RB5 ON dbo.HOPDONG(MaPhong) WHERE TrangThai='HieuLuc';
CREATE UNIQUE INDEX UX_HD_RB6 ON dbo.HOPDONG(MaPhieu) WHERE MaPhieu IS NOT NULL;
CREATE INDEX IX_HD_Khach ON dbo.HOPDONG(MaKhach,TrangThai);
CREATE TABLE dbo.CUTRU (
    MaHopDong int NOT NULL REFERENCES dbo.HOPDONG,
    MaKhach int NOT NULL REFERENCES dbo.KHACHTHUE,
    NgayVao date NOT NULL,
    NgayRa date NULL,
    DaKhaiBao bit NOT NULL DEFAULT 0,
    NgayKhaiBao date NULL,
    PRIMARY KEY (MaHopDong, MaKhach),
    CHECK (NgayRa>=NgayVao),
    CHECK ((DaKhaiBao=1 AND NgayKhaiBao IS NOT NULL) OR (DaKhaiBao=0 AND NgayKhaiBao IS NULL))
);
CREATE TABLE dbo.CHISODICHVU (
    MaChiSo int IDENTITY PRIMARY KEY,
    MaPhong int NOT NULL REFERENCES dbo.PHONG,
    MaDV int NOT NULL REFERENCES dbo.DICHVU,
    Thang tinyint NOT NULL CHECK (Thang BETWEEN 1 AND 12),
    Nam smallint NOT NULL CHECK (Nam BETWEEN 1900 AND 9998),
    ChiSoCu int NOT NULL CHECK (ChiSoCu>=0),
    ChiSoMoi int NOT NULL,
    NgayGhi date NOT NULL,
    MaND int NOT NULL REFERENCES dbo.NGUOIDUNG,
    GhiChu nvarchar(200) NULL,
    CONSTRAINT UQ_ChiSo_RB7 UNIQUE (MaPhong, MaDV, Nam, Thang),
    CHECK (ChiSoMoi>=ChiSoCu)
);
CREATE TABLE dbo.HOADON (
    MaHoaDon int IDENTITY PRIMARY KEY,
    MaHopDong int NOT NULL REFERENCES dbo.HOPDONG,
    Thang tinyint NOT NULL CHECK (Thang BETWEEN 1 AND 12),
    Nam smallint NOT NULL CHECK (Nam BETWEEN 1900 AND 9998),
    NgayLap date NOT NULL,
    HanThanhToan date NOT NULL,
    TongTien decimal(12,0) NOT NULL DEFAULT 0 CHECK (TongTien>=0),
    TrangThai nvarchar(15) NOT NULL DEFAULT 'ChuaThu' CHECK (TrangThai IN ('ChuaThu','MotPhan','DaThu')),
    MaND int NOT NULL REFERENCES dbo.NGUOIDUNG,
    TruCoc decimal(12,0) NOT NULL DEFAULT 0 CHECK (TruCoc>=0),
    CONSTRAINT UQ_HoaDon_RB8 UNIQUE (MaHopDong,Nam,Thang)
);
CREATE TABLE dbo.CHITIETHOADON (
    MaCT int IDENTITY PRIMARY KEY,
    MaHoaDon int NOT NULL REFERENCES dbo.HOADON,
    MaDV int NULL REFERENCES dbo.DICHVU,
    NoiDung nvarchar(100) NOT NULL,
    SoLuong decimal(10,2) NOT NULL CHECK (SoLuong>=0),
    DonGia decimal(12,0) NOT NULL CHECK (DonGia>=0),
    ThanhTien AS CONVERT(decimal(12,0),SoLuong*DonGia) PERSISTED
);
CREATE INDEX IX_CT_HD ON dbo.CHITIETHOADON(MaHoaDon);
CREATE TABLE dbo.PHIEUTHU (
    MaPhieuThu int IDENTITY PRIMARY KEY,
    MaHoaDon int NOT NULL REFERENCES dbo.HOADON,
    MaND int NOT NULL REFERENCES dbo.NGUOIDUNG,
    NgayThu date NOT NULL,
    SoTien decimal(12,0) NOT NULL CHECK (SoTien>0),
    HinhThuc nvarchar(15) NOT NULL CHECK (HinhThuc IN ('TienMat','ChuyenKhoan')),
    GhiChu nvarchar(200) NULL
);
CREATE INDEX IX_PT_HD ON dbo.PHIEUTHU(MaHoaDon) INCLUDE(SoTien);
CREATE INDEX IX_PT_Ngay ON dbo.PHIEUTHU(NgayThu) INCLUDE(SoTien);
CREATE TABLE dbo.YEUCAUSUACHUA (
    MaYC int IDENTITY PRIMARY KEY,
    MaPhong int NOT NULL REFERENCES dbo.PHONG,
    MaKhach int NOT NULL REFERENCES dbo.KHACHTHUE,
    MaND int NULL REFERENCES dbo.NGUOIDUNG,
    NgayGui datetime NOT NULL,
    MoTa nvarchar(500) NOT NULL,
    MucDo nvarchar(10) NOT NULL CHECK (MucDo IN ('Thuong','Khan')),
    TrangThai nvarchar(15) NOT NULL DEFAULT 'Moi'
        CHECK (TrangThai IN ('Moi','DangXuLy','ChoDuyet','HoanThanh','KhongThucHien')),
    NguoiSua nvarchar(100) NULL,
    NgayHoanThanh date NULL,
    ChiPhi decimal(12,0) NULL CHECK (ChiPhi>=0),
    GhiChu nvarchar(500) NULL,
    DaDuyet decimal(12,0) NULL CHECK (DaDuyet>=0),
    LichSu nvarchar(max) NOT NULL DEFAULT '[]' CHECK (ISJSON(LichSu)=1)
);
CREATE INDEX IX_YC_Khach ON dbo.YEUCAUSUACHUA(MaKhach,MaPhong);
CREATE TABLE dbo.BIENBANTHANHLY (
    MaBB int IDENTITY PRIMARY KEY,
    MaHopDong int NOT NULL UNIQUE REFERENCES dbo.HOPDONG,
    MaND int NOT NULL REFERENCES dbo.NGUOIDUNG,
    NgayTra date NOT NULL,
    ChiPhiKhauTru decimal(12,0) NOT NULL CHECK (ChiPhiKhauTru>=0),
    CongNoConLai decimal(12,0) NOT NULL CHECK (CongNoConLai>=0),
    TienCocHoan decimal(12,0) NOT NULL,
    LyDoKhauTru nvarchar(300) NULL
);
COMMIT;
GO
