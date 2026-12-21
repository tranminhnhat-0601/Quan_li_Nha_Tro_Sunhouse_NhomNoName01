# Cơ sở dữ liệu Sunhouse

Bộ T-SQL dành cho SQL Server 2019 trở lên, đã chạy thử trên SQL Server 2022. Tệp dùng UTF-8 có BOM để SSMS nhận diện tiếng Việt. Dùng cửa sổ truy vấn kết nối đúng máy chủ và chạy nguyên tệp theo thứ tự sau.

| Thứ tự | Tệp | Kết quả |
| --- | --- | --- |
| 1 | [01_TaoBang.sql](01_TaoBang.sql) | Tạo CSDL Sunhouse, 14 bảng, 23 khóa ngoại, chỉ mục và ràng buộc |
| 2 | [02_ViewProcTrigger.sql](02_ViewProcTrigger.sql) | Tạo hoặc cập nhật 4 view, 2 hàm, 4 thủ tục và 7 trigger |
| 3 | [03_DuLieuMau.sql](03_DuLieuMau.sql) | Nạp dữ liệu hư cấu theo tháng hiện tại ở Việt Nam trong một giao dịch |

Tệp `.gitkeep` giữ cấu trúc thư mục theo mẫu. Các script không có thao tác xóa CSDL. Bước 01 bỏ qua khi có bảng LOAIPHONG, bước 03 bỏ qua khi có dữ liệu danh mục, khách hoặc tài khoản. Đây là bộ tạo mới, không phải công cụ nâng cấp lược đồ cũ. Với dự án đầy đủ, có thể dùng `npm run db:init` ở thư mục gốc để chạy cả ba tập lệnh. Nếu đổi `DB_NAME`, trình khởi tạo tự thay tên CSDL trong phiên chạy.

## Dữ liệu kiểm tra

| Nhóm | Số lượng sau khi nạp |
| --- | --- |
| LOAIPHONG, PHONG | 3 loại, 18 phòng trong 3 tầng. 11 đang thuê, 4 trống, 2 đã giữ, 1 ngừng sử dụng |
| KHACHTHUE, NGUOIDUNG | 16 hồ sơ, 3 tài khoản. Mật khẩu lưu dưới dạng băm scrypt với muối riêng |
| PHIEUDATCOC, HOPDONG, CUTRU | 3 phiếu cọc, 12 hợp đồng, 13 dòng cư trú |
| DICHVU, CHISODICHVU | 4 dịch vụ, 136 dòng chỉ số |
| HOADON, CHITIETHOADON, PHIEUTHU | 68 hóa đơn, 337 dòng chi tiết, 64 phiếu thu |
| YEUCAUSUACHUA, BIENBANTHANHLY | 3 sự cố và 1 biên bản đã thanh lý |

Tài khoản thử là `chutro`, `quanly01` và `khach102`, cùng mật khẩu `123456`. Tên đăng nhập và mật khẩu dành riêng cho ứng dụng. Hóa đơn P101 trong quá khứ minh họa biểu mẫu trong báo cáo. Giá phòng 3.000.000 đồng cộng 92 kWh × 3.500 đồng, 8 m³ × 20.000 đồng và phí cố định 100.000 đồng cho tổng **3.582.000 đồng**.

```sql
USE Sunhouse;
SELECT TrangThai, COUNT(*) AS SoPhong FROM dbo.PHONG GROUP BY TrangThai;
SELECT TrangThai, COUNT(*) AS SoHoaDon FROM dbo.HOADON GROUP BY TrangThai;
SELECT MaHoaDon, TenPhong, TongTien, DaThu, TruCoc, ConNo, SoNgayQuaHan
FROM dbo.vw_CongNo WHERE ConNo > 0 ORDER BY HanThanhToan;
SELECT * FROM dbo.vw_DoanhThu ORDER BY Nam, Thang;
SELECT * FROM dbo.vw_TieuThu WHERE TenPhong=N'P101';
-- Truy vấn đối chiếu sau phải trả về 0 dòng.
SELECT h.MaHoaDon FROM dbo.HOADON h
LEFT JOIN dbo.CHITIETHOADON c ON c.MaHoaDon=h.MaHoaDon
GROUP BY h.MaHoaDon, h.TongTien HAVING h.TongTien <> ISNULL(SUM(c.ThanhTien),0);
```

## Đối chiếu chương 3 của báo cáo

| Ràng buộc | Nơi thực thi |
| --- | --- |
| RB1–RB4 | UNIQUE, CHECK, khóa ngoại và kiểm tra đầu vào API. CCCD đủ 12 chữ số, kể cả số 0 đầu |
| RB5–RB6 | Hai chỉ mục duy nhất có lọc trên HOPDONG. Một phòng chỉ có một hợp đồng hiệu lực, một phiếu chỉ quy đổi một lần |
| RB7 | Khóa duy nhất, CHECK và tr_ChiSo kiểm tra kỳ trước, kỳ sau, khóa kỳ đã lập hóa đơn. Thay đồng hồ được phép đặt số cũ bằng 0 khi ghi chú chứa “thay đồng hồ” |
| RB8 | Khóa duy nhất theo hợp đồng, năm, tháng và usp_LapHoaDon kiểm tra thêm theo phòng |
| RB9–RB10 | Cột ThanhTien, tr_ChiTiet, tr_HoaDon và tr_PhieuThu cập nhật tổng và trạng thái. usp_ThuTien khóa hóa đơn khi thu |
| RB11 | Khóa duy nhất trên MaHopDong của biên bản, usp_ThanhLy và tr_BienBan kiểm tra quyết toán |
| RB12 | CK_ND_RB12 ràng buộc vai trò với hồ sơ khách |
| RB13 | tr_GiuPhong, tr_HopDong và usp_HetHanDatCoc đồng bộ trạng thái, kiểm tra phiếu cọc |
| RB14 | Backend lọc hóa đơn, dòng chi tiết và yêu cầu theo MaKhach trong phiên đăng nhập. Không cấp tài khoản SQL cho khách thuê |

Bốn view là `vw_Phong`, `vw_CongNo`, `vw_DoanhThu` và `vw_TieuThu`. Hai hàm `fn_GiaDichVu` và `fn_DongHoaDon` dùng chung đơn giá và cách tính khi xem trước và phát hành.

## Quy ước triển khai

- Giữ 14 bảng theo báo cáo. Cột GioiTinh dùng nvarchar(4) để chứa “Khác”. DICHVU có thêm LichSuGia, HOADON có TruCoc, YEUCAUSUACHUA có GhiChu, DaDuyet và LichSu. Lịch sử giá và sửa chữa dùng JSON có kiểm tra định dạng.
- Loại thứ ba là Ban công theo báo cáo. Đơn giá rác 30.000 đồng và internet 70.000 đồng là cách chia giả định cho gói 100.000 đồng/phòng/tháng của giao diện. Chủ trọ có thể đổi giá. Hóa đơn đã phát hành lưu giá tại thời điểm lập.
- Tiền cọc hợp đồng bằng một tháng thuê theo QT2. Tiền thu bằng tiền mặt hoặc chuyển khoản. Hạn hóa đơn tháng là ngày 10 tháng kế tiếp theo bản HTML. Múi giờ nghiệp vụ là UTC+7.
- Theo màn hình thanh lý, nếu tháng trả phòng chưa có hóa đơn, hóa đơn cuối chỉ tính điện nước còn thiếu. Không tự tính thêm tiền phòng theo ngày. Nếu tháng đã lập hóa đơn, dùng lại hóa đơn và yêu cầu số cuối khớp với số đã chốt. Mỗi phòng có một bộ chỉ số mỗi tháng. Việc tách hai kỳ sử dụng cho hai khách đổi phòng trong cùng tháng nằm ngoài mô hình này.
- Tiền hoàn bằng cọc trừ hư hỏng và toàn bộ dư nợ trước bù trừ. Phần cọc còn sau khi trừ hư hỏng cấn vào nợ cũ nhất trước. Nếu hư hỏng vượt cọc, phần vượt được thêm vào hóa đơn cuối. Cột TruCoc tách riêng khoản bù trừ để doanh thu tiền thu không bị tính hai lần. Trả hết nợ sau thanh lý sẽ chuyển hợp đồng từ KetThucConNo thành KetThuc.

## Sao lưu và khôi phục

Chạy `npm run backup` từ thư mục dự án đầy đủ. Tệp .bak nằm trên **máy SQL Server**, trong thư mục mặc định của instance hoặc thư mục `BACKUP_DIR` đã cấp quyền ghi cho dịch vụ SQL. Lệnh dùng COPY_ONLY, CHECKSUM và RESTORE VERIFYONLY. Với Docker, sao chép tệp ra khỏi volume bằng `docker compose cp db:/duong/dan/ten.bak ./ten.bak`, thay đường dẫn bằng kết quả lệnh sao lưu.

Để chạy định kỳ trên Windows, tạo tác vụ hằng ngày trong Task Scheduler. Chọn chương trình `cmd.exe`, đối số `/c npm run backup` và đặt **Start in** là thư mục chứa package.json. Trên Linux có thể đặt lịch cron với thư mục làm việc và đường dẫn npm phù hợp. Kiểm tra nhật ký, dung lượng lưu trữ và định kỳ thử khôi phục.

Trong SSMS, chọn **Databases → Restore Database → Device** và chọn tệp .bak. Đặt tên đích mới, ví dụ `Sunhouse_KiemTra`, vào **Files** để đặt tên tệp vật lý riêng, rồi thực hiện restore. Đối chiếu số phòng, hóa đơn và dư nợ trước khi đổi DB_NAME sang bản vừa phục hồi. Giữ nguyên CSDL nguồn để có thể đối chiếu.
