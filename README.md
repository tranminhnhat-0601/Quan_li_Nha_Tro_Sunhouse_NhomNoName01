# Sunhouse · Quản lý nhà trọ

Cài Node.js 22.13 trở lên (khuyến nghị Node.js 24 LTS), Docker Desktop có Compose và bật Linux containers trên máy x86-64. Mở terminal ở thư mục chứa `package.json`. Cấu hình Compose dùng SQL Server 2022 Developer cho phát triển, kiểm thử và chấp nhận điều khoản giấy phép Microsoft khi khởi chạy.

```sh
npm ci
npm run db:config
docker compose up -d
npm run db:init
npm start
```

Mở **http://127.0.0.1:3000**. Lệnh `db:config` sinh mật khẩu SQL ngẫu nhiên trong `.env` và giữ nguyên tệp đã có. Hãy giữ `.env` cùng volume Docker. Các lần sau chỉ cần chạy `docker compose up -d` và `npm start`. Dừng web bằng Ctrl+C, dừng máy chủ SQL bằng `docker compose stop`.

## Dùng SQL Server có sẵn trên Windows

1. Cài Node.js và chạy `npm ci` trong thư mục dự án. Dùng SQL Server 2019 trở lên. Đã thử với SQL Server 2022.
2. Sao chép `.env.example` thành `.env`. Đặt `DB_HOST` là tên máy hoặc IP, `DB_PORT` là cổng TCP, `DB_USER` và `DB_PASSWORD` là tài khoản SQL Server Authentication. Nếu dùng SQL Express, bật TCP/IP trong SQL Server Configuration Manager, đặt cổng TCP tĩnh cho instance và khởi động lại dịch vụ. Không thêm tên instance vào IP khi đã dùng cổng.
3. Chọn một trong hai cách khởi tạo. Chạy `npm run db:init` bằng tài khoản có quyền tạo CSDL. Hoặc mở SSMS, thực thi lần lượt toàn bộ các tệp [01](Database/01_TaoBang.sql), [02](Database/02_ViewProcTrigger.sql), [03](Database/03_DuLieuMau.sql) rồi đặt `DB_NAME=Sunhouse`.
4. Chạy `npm start` và mở **http://127.0.0.1:3000**. Có thể kiểm tra kết nối qua `/api/health`. Tránh mở trực tiếp `Frontend/index.html` bằng giao thức file.

Nếu cổng 1433 đã được sử dụng, đặt `DB_PORT` trong `.env` trước khi tạo container. Nếu báo lỗi kết nối, xem `docker compose logs db` và đợi thông báo SQL Server đã sẵn sàng. Với một volume đã tồn tại, phải dùng mật khẩu lúc khởi tạo volume. Đổi `.env` không tự đổi mật khẩu trong SQL Server.

## Tài khoản mẫu

Mật khẩu thử nghiệm chung là **123456**. Đây là các tài khoản ứng dụng, khác tài khoản kết nối SQL.

| Tên đăng nhập | Vai trò | Chức năng chính |
| --- | --- | --- |
| `chutro` | Chủ trọ | Toàn bộ nghiệp vụ quản lý, phòng, loại phòng, dịch vụ, duyệt chi phí, phân quyền và báo cáo |
| `quanly01` | Quản lý | Tra cứu phòng, khách, đặt cọc, hợp đồng, lưu trú, điện nước, hóa đơn, thu tiền, sửa chữa và thanh lý |
| `khach102` | Khách P102 | Xem hóa đơn của mình, gửi sự cố cho phòng đang thuê và theo dõi yêu cầu đã gửi |

## Thử một vòng nghiệp vụ

- Vào **Đặt cọc**, chọn phiếu P104 và bấm **Lập hợp đồng**. Kiểm tra khách đại diện, thêm người ở cùng nếu cần rồi lưu và xuất mẫu. Khi đã khai báo thực tế, bấm **Xác nhận đã khai báo**. Có thể mở lại từ mã hợp đồng trong danh sách.
- Vào **Điện nước** ở tháng hiện tại. Với P103, tăng điện 92 kWh và nước 8 m³, lưu cả hai. Mở **Hóa đơn & thu tiền**, đổi từ tháng trước sang tháng hiện tại, bấm lập hóa đơn và xem trước. Với giá gốc, P103 có tổng 3.082.000 đồng. Sau xác nhận, thử thu một phần, in phiếu và xem công nợ.
- Đăng nhập bằng khách P102 ở trình duyệt khác để gửi sự cố. Bên quản lý chọn **Làm mới dữ liệu**. Chi phí trên 500.000 đồng cần chủ trọ duyệt. Nếu tăng cao hơn mức đã duyệt, hệ thống yêu cầu duyệt lại.
- **Thanh lý** chốt điện, nước cuối và hiển thị số hoàn cọc hoặc cần thu thêm. Xác nhận sẽ trả phòng và lưu biên bản. Phần nợ chưa hết vẫn thu được ở hóa đơn tương ứng.
- **Báo cáo** cho phép chọn khoảng tháng, in hoặc xuất CSV. Công nợ tính theo các hóa đơn phát sinh trong kỳ, còn thực thu tính theo ngày ghi phiếu thu.

## Tổ chức mã nguồn

| Vị trí | Nội dung |
| --- | --- |
| `Frontend/index.html`, `Frontend/app.js` | Bố cục và các màn hình từ bản HTML gốc, kết nối API cùng nguồn |
| `Backend/app.js`, `server.js`, `password.js` | HTTP, phiên đăng nhập, phân quyền, băm mật khẩu scrypt |
| `Backend/rentals.js`, `billing.js`, `repairs.js`, `report.js` | Nghiệp vụ, kiểm tra quyền theo chức năng, báo cáo |
| `Backend/db.js`, `state.js`, `validation.js` | Kết nối, giao dịch, kiểm tra dữ liệu và lọc kết quả theo tài khoản |
| [Database](Database/README.md) | 14 bảng, ràng buộc RB1–RB14, thủ tục, trigger và dữ liệu mẫu |
| [Backend/README.md](Backend/README.md) | Danh mục API và ví dụ gọi thử |
| `tests/sunhouse.test.js` | Kiểm thử HTTP và SQL Server trên CSDL tạm riêng |

## Dùng dữ liệu riêng và vận hành

- Để bắt đầu trống, đặt `DB_NAME` mới và `SUNHOUSE_INITIAL_PASSWORD` từ 8 đến 128 ký tự trong `.env`, sau đó chạy `npm run db:init -- --empty`. Xóa biến mật khẩu ban đầu khỏi tệp sau khi tạo xong. Đăng nhập bằng `chutro`, tạo dịch vụ tên **Điện** và **Nước** cùng giá, ngày áp dụng, thêm phí cố định rồi khai báo loại phòng và phòng. Tùy chọn này không xóa bản ghi đã có.
- Chạy `npm test` bằng tài khoản SQL có quyền tạo và xóa CSDL thử. Mỗi lần chạy dùng tên ngẫu nhiên bắt đầu bằng `Sunhouse_Test_`. Bài kiểm thử tự dọn CSDL do chính nó tạo.
- Chạy `npm run backup` để sao lưu và kiểm tra checksum. Xem [hướng dẫn sao lưu và khôi phục](Database/README.md#sao-lưu-và-khôi-phục). Lịch tự động cần được cấu hình trên máy vận hành.
- Phạm vi thiết kế là một nhà trọ nhỏ, một tiến trình web. Phiên nằm trong bộ nhớ, hết hạn sau 8 giờ hoặc 7 ngày khi ghi nhớ, và mất khi máy chủ Node khởi động lại. Mỗi lần xem dữ liệu hoặc ghi nghiệp vụ quản lý đều cập nhật phiếu quá hạn. Thao tác ghi dùng giao dịch SQL và khóa ứng dụng dùng chung để tránh tranh chấp.
- Mặc định web và cổng SQL chỉ lắng nghe trên máy cục bộ. Trước khi dùng dữ liệu thật, thay mật khẩu mẫu, dùng phiên bản SQL được cấp phép phù hợp, tách tài khoản ứng dụng khỏi tài khoản quản trị SQL, giới hạn quyền vào CSDL này, triển khai HTTPS, đặt `COOKIE_SECURE=true` và dùng chứng chỉ SQL hợp lệ với `DB_TRUST_CERT=false`. Không chia sẻ tệp `.env` hoặc bản sao lưu chứa hồ sơ khách.
