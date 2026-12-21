# 🏠 SUNHOUSE – HỆ THỐNG QUẢN LÝ NHÀ TRỌ

**Ứng dụng web giúp chủ trọ và người quản lý theo dõi phòng thuê, hợp đồng và công nợ. Khách thuê có thể xem hóa đơn và gửi yêu cầu sửa chữa ngay trên ứng dụng.**

* **Học phần** – Phân tích thiết kế hướng đối tượng
* **Lớp học phần** – `PTTKHĐT-N3-T456-HK1/26-27`
* **Nhóm thực hiện** – NoName01
* **Giảng viên hướng dẫn** – ThS. Nguyễn Văn Thịnh

---

## 👥 THÀNH VIÊN VÀ PHÂN CÔNG NHIỆM VỤ

| STT | Họ và tên | MSSV | Vai trò & phụ trách chính |
| :-: | :--- | :--- | :--- |
| 1 | Lương Trường Thành | `50.01.104.148` | Nhóm trưởng – Điều phối, rà soát sơ đồ và tổng hợp báo cáo |
| 2 | Nguyễn Thành Công | `50.01.104.019` | Thành viên – Mô hình hóa nghiệp vụ và thiết kế cơ sở dữ liệu |
| 3 | Trương Anh Tuấn | `50.01.104.176` | Thành viên – Mô hình hóa chức năng và thiết kế giao diện |
| 4 | Trần Minh Nhật | `50.01.104.110` | Thành viên – Xây dựng và kiểm tra sơ đồ lớp ở mức phân tích và thiết kế |

### Chi tiết phạm vi công việc từng thành viên

1. **Lương Trường Thành (Nhóm trưởng – Điều phối và tổng hợp)**
   * Phân công công việc, viết phần mở đầu, Chương 1, phần giới thiệu và kết chương của Chương 3. Rà soát, vẽ lại các sơ đồ ở Chương 2 và Chương 3, tổng hợp và định dạng báo cáo.
   * Thiết kế chức năng **Đăng nhập** (`UC01`) và **Thêm phòng** (`UC02`).
2. **Nguyễn Thành Công (Nghiệp vụ và cơ sở dữ liệu)**
   * Mô hình hóa quy trình nghiệp vụ ở mục 2.2, thiết kế các bảng, quan hệ và ràng buộc toàn vẹn ở mục 3.2.
   * Thiết kế chức năng **Lập hợp đồng thuê phòng** (`UC09`) và **Ghi chỉ số điện nước** (`UC11`).
3. **Trương Anh Tuấn (Chức năng và giao diện)**
   * Mô hình hóa chức năng của hệ thống ở mục 2.3 và thiết kế giao diện người dùng ở mục 3.3.
   * Thiết kế chức năng **Lập hóa đơn hằng tháng** (`UC12`), **Ghi nhận thanh toán** (`UC13`) và **Gửi yêu cầu sửa chữa** (`UC16`).
4. **Trần Minh Nhật (Sơ đồ lớp và thiết kế chức năng)**
   * Xây dựng sơ đồ lớp mức phân tích ở mục 2.4 và sơ đồ lớp mức thiết kế ở mục 3.4. Kiểm tra tính nhất quán giữa các sơ đồ.
   * Thiết kế chức năng **Xử lý yêu cầu sửa chữa** (`UC17`) và **Thanh lý hợp đồng, quyết toán tiền cọc** (`UC18`–`UC20`).

---

## 📁 CẤU TRÚC THƯ MỤC DỰ ÁN

```text
Sunhouse/
├── Backend/
│   ├── server.js                 # Khởi động máy chủ web
│   ├── app.js                    # Định tuyến API, phiên đăng nhập và phân quyền
│   ├── db.js                     # Kết nối SQL Server và quản lý giao dịch
│   ├── state.js                  # Truy vấn dữ liệu theo quyền người dùng
│   ├── password.js               # Băm và kiểm tra mật khẩu
│   ├── validation.js             # Kiểm tra dữ liệu đầu vào
│   ├── rentals.js                # Đặt cọc, hợp đồng và lưu trú
│   ├── billing.js                # Điện nước, hóa đơn, thu tiền và thanh lý
│   ├── repairs.js                # Tiếp nhận, duyệt và xử lý sửa chữa
│   ├── report.js                 # Tổng hợp số liệu báo cáo
│   ├── configure.js              # Tạo cấu hình kết nối cho Docker
│   ├── init.js                   # Khởi tạo cơ sở dữ liệu
│   ├── backup.js                 # Sao lưu và kiểm tra bản sao
│   └── README.md                 # Tài liệu API
├── Database/
│   ├── .gitkeep
│   ├── 01_TaoBang.sql            # Tạo bảng, khóa và ràng buộc
│   ├── 02_ViewProcTrigger.sql    # Khung nhìn, thủ tục, hàm và trigger
│   ├── 03_DuLieuMau.sql          # Dữ liệu và tài khoản chạy thử
│   └── README.md                 # Lược đồ, truy vấn kiểm tra và khôi phục
├── Frontend/
│   ├── index.html                # Bố cục và giao diện tiếng Việt
│   └── app.js                    # Xử lý thao tác trên trình duyệt và gọi API
├── tests/
│   └── sunhouse.test.js          # Kiểm thử tích hợp HTTP và SQL Server
├── .env.example                  # Cấu hình mẫu
├── .gitignore                    # Loại trừ tệp cục bộ khỏi Git
├── compose.yaml                  # SQL Server 2022 Developer trên Docker
├── package.json                  # Thư viện và lệnh npm
├── package-lock.json             # Phiên bản thư viện dùng khi cài đặt
└── README.md                     # Tổng quan dự án và hướng dẫn chạy
```

Xem thêm [danh mục API](Backend/README.md) và [tài liệu cơ sở dữ liệu](Database/README.md).

---

## 🚀 HƯỚNG DẪN CÀI ĐẶT VÀ VẬN HÀNH

Giao diện sử dụng **HTML, CSS và JavaScript**. Máy chủ **Node.js và Express 5** phục vụ giao diện, kiểm tra dữ liệu bằng `zod` và truy vấn **SQL Server** qua thư viện `mssql`.

### 1. Yêu cầu hệ thống

* [Node.js](https://nodejs.org/) từ **22.13** trở lên, khuyến nghị **24 LTS**, kèm theo npm.
* Trình duyệt Chrome, Edge hoặc Firefox. Các lệnh bên dưới dùng PowerShell trên Windows.
* Chọn **một** môi trường cơ sở dữ liệu ở bước 3. Dùng **cách A** nếu đã cài SQL Server trên Windows hoặc **cách B** nếu muốn chạy SQL Server bằng Docker.

### 2. Cài đặt môi trường

Nếu đã cài Git, mở PowerShell và tải mã nguồn bằng hai lệnh sau.

```powershell
git clone https://github.com/tranminhnhat-0601/Quan_li_Nha_Tro_Sunhouse_NhomNoName01.git
Set-Location .\Quan_li_Nha_Tro_Sunhouse_NhomNoName01
```

Nếu dùng bản ZIP, giải nén rồi mở thư mục chứa **cả `package.json` và `package-lock.json`** trong VS Code. Chọn **Terminal → New Terminal**. Nếu có hai thư mục `Sunhouse` lồng nhau, hãy mở thư mục bên trong.

Kiểm tra phiên bản và cài các thư viện của dự án.

```powershell
node --version
npm --version
npm ci
```

### 3. Cấu hình SQL Server và nạp dữ liệu mẫu

#### Cách A – SQL Server có sẵn trên Windows

Dùng **SQL Server 2019 trở lên** và **SQL Server Management Studio (SSMS)**. Bật chế độ xác thực hỗn hợp (Mixed Mode) và TCP/IP cho phiên bản SQL Server đang dùng. Nếu thay đổi giao thức hoặc cổng, hãy khởi động lại dịch vụ SQL Server.

1. Kết nối SSMS bằng tài khoản có quyền tạo cơ sở dữ liệu. Nếu cài mới, mở và chạy toàn bộ từng tệp theo thứ tự [01_TaoBang.sql](Database/01_TaoBang.sql) → [02_ViewProcTrigger.sql](Database/02_ViewProcTrigger.sql) → [03_DuLieuMau.sql](Database/03_DuLieuMau.sql). Nếu `Sunhouse` đã có đầy đủ bảng và dữ liệu mẫu, bỏ qua bước này.
2. Trong **Security → Logins**, tạo hoặc chọn tài khoản SQL dành cho ứng dụng, ví dụ `sunhouse_user`. Trong **User Mapping**, chọn `Sunhouse`, ánh xạ đến người dùng cùng tên và chọn hai vai trò `db_datareader`, `db_datawriter`.
3. Với người dùng `sunhouse_user` đã ánh xạ, chạy lệnh sau trong SSMS để cấp quyền thực thi các thủ tục và hàm của ứng dụng.

```sql
USE [Sunhouse];
GO
GRANT EXECUTE ON SCHEMA::dbo TO [sunhouse_user];
GO
```

Quay lại PowerShell và tạo tệp cấu hình nếu chưa có.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Mở `.env`, điền đúng cổng TCP và mật khẩu của tài khoản SQL vừa chọn. Ví dụ dưới đây dành cho máy cục bộ dùng cổng `1433`.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=1433
DB_NAME=Sunhouse
DB_USER=sunhouse_user
DB_PASSWORD="THAY_BANG_MAT_KHAU_SQL"
DB_ENCRYPT=true
DB_TRUST_CERT=true
PORT=3000
HOST=127.0.0.1
COOKIE_SECURE=false
```

Lưu `.env` rồi chuyển sang **bước 4**. Giữ tệp này trên máy cá nhân. Khi chia sẻ mã nguồn, chỉ gửi `.env.example`.

#### Cách B – SQL Server 2022 Developer trên Docker

Cài Docker Desktop có Docker Compose, bật Linux containers trên máy x86-64 và khởi động Docker Desktop. Cấu hình [compose.yaml](compose.yaml) dùng bản Developer cho phát triển và kiểm thử. Khi khởi chạy, bạn chấp nhận điều khoản sử dụng SQL Server của Microsoft.

Với bản mã nguồn mới giải nén, chạy lần lượt các lệnh sau.

```powershell
npm run db:config
docker compose up -d
npm run db:init
```

`db:config` tạo `.env` với mật khẩu SQL ngẫu nhiên và giữ nguyên tệp đã tồn tại. Nếu cổng `1433` đang bận, đổi `DB_PORT` sang một cổng trống trong `.env` trước khi chạy `docker compose up -d`. Giữ lại `.env` để kết nối với dữ liệu Docker trong những lần chạy sau.

### 4. Chạy chương trình

```powershell
npm start
```

Giữ terminal đang chạy và mở **[http://127.0.0.1:3000](http://127.0.0.1:3000)**. Truy cập [`/api/health`](http://127.0.0.1:3000/api/health) để kiểm tra kết nối. Khi máy chủ truy vấn được SQL Server, API trả về `{"ok":true}`.

**Tài khoản chạy thử** dùng chung mật khẩu `123456` sau khi nạp dữ liệu mẫu. Mật khẩu này chỉ dùng trên màn hình đăng nhập Sunhouse. Biến `DB_PASSWORD` trong `.env` phải chứa mật khẩu đăng nhập SQL Server.

| Tên đăng nhập | Vai trò | Thao tác có thể thử |
| :--- | :--- | :--- |
| `chutro` | Chủ trọ | Quản lý phòng, dịch vụ và tài khoản, duyệt chi phí sửa chữa, xem báo cáo và xuất CSV |
| `quanly01` | Quản lý | Lập hợp đồng, ghi điện nước, lập hóa đơn, thu tiền, xử lý sửa chữa và thanh lý |
| `khach102` | Khách thuê P102 | Xem hóa đơn của mình, gửi yêu cầu sửa chữa và theo dõi tiến độ |

Dừng máy chủ web bằng **Ctrl+C**. Nếu dùng Docker, chạy thêm `docker compose stop`. Ở lần chạy tiếp theo với Docker, khởi động lại SQL Server bằng `docker compose up -d` rồi chạy `npm start`.

### 5. Chạy bộ kiểm thử tự động (`npm test`)

Dùng môi trường kiểm thử có tài khoản SQL được phép tạo và xóa cơ sở dữ liệu thử nghiệm. Mở terminal tại thư mục gốc dự án và chạy lệnh sau khi SQL Server đã sẵn sàng.

```powershell
npm test
```

[Bộ kiểm thử](tests/sunhouse.test.js) tạo cơ sở dữ liệu tạm có tên bắt đầu bằng `Sunhouse_Test_` và tự dọn sau khi chạy. Các bài kiểm tra bao gồm phân quyền, đặt cọc, hợp đồng, hóa đơn, ngăn thu trùng, duyệt sửa chữa, thanh lý và chạy lại tập lệnh SQL. Kiểm tra dòng `fail 0` trong kết quả.

---

## 📦 CƠ SỞ DỮ LIỆU VÀ DỮ LIỆU MẪU

Ba tập lệnh SQL tạo **14 bảng, 23 khóa ngoại, 4 khung nhìn, 4 thủ tục lưu trữ, 2 hàm và 7 trigger**. Dữ liệu minh họa được tạo theo tháng hiện tại ở Việt Nam. Bảng dưới đây cho biết số bản ghi ở lần nạp mẫu đầu tiên.

| Nhóm dữ liệu | Kết quả dự kiến |
| :--- | :--- |
| Phòng trọ | 18 phòng trên 3 tầng, gồm 11 phòng đang thuê, 4 phòng trống, 2 phòng giữ chỗ và 1 phòng ngừng sử dụng |
| Khách thuê và lưu trú | 16 hồ sơ khách thuê, 13 bản ghi cư trú và 3 tài khoản ứng dụng |
| Đặt cọc và hợp đồng | 3 phiếu đặt cọc, 12 hợp đồng và 1 biên bản thanh lý |
| Dịch vụ | Điện, nước, rác và Internet, với 136 bản ghi chỉ số điện nước |
| Hóa đơn và thanh toán | 68 hóa đơn, 337 dòng chi tiết và 64 phiếu thu |
| Sửa chữa | 3 yêu cầu ở các trạng thái khác nhau |

Để kiểm tra nhanh trong SSMS, chạy truy vấn sau trên cơ sở dữ liệu vừa khởi tạo.

```sql
USE [Sunhouse];
GO
SELECT
    (SELECT COUNT(*) FROM dbo.PHONG)     AS SoPhong,
    (SELECT COUNT(*) FROM dbo.KHACHTHUE) AS SoKhachThue,
    (SELECT COUNT(*) FROM dbo.HOPDONG)   AS SoHopDong,
    (SELECT COUNT(*) FROM dbo.HOADON)    AS SoHoaDon,
    (SELECT COUNT(*) FROM dbo.PHIEUTHU)  AS SoPhieuThu;
```

---

## 📊 KỊCH BẢN CHẠY THỬ VÀ ĐỐI CHIẾU KẾT QUẢ

### 1. Lập hóa đơn và thu tiền phòng P103

Dùng tài khoản `quanly01` trên bộ dữ liệu mới nạp, khi P103 chưa có hóa đơn tháng hiện tại.

1. Vào **Điện nước**, chọn tháng hiện tại và tìm **P103**. Nhập chỉ số điện mới bằng chỉ số cũ cộng **92 kWh**, chỉ số nước mới bằng chỉ số cũ cộng **8 m³**. Lưu cả hai chỉ số.
2. Mở **Hóa đơn & thu tiền**. Chọn lại **tháng hiện tại** vì màn hình mặc định hiển thị tháng trước. Bấm **Lập hóa đơn cả tháng** rồi tìm P103 trong bảng xem trước.
3. Kiểm tra danh sách phòng trước khi xác nhận vì thao tác này lập hóa đơn cho tất cả phòng đủ điều kiện. Nếu chỉ P103 vừa được ghi đủ chỉ số, bảng xem trước có một hóa đơn với các khoản sau.

| Khoản thu | Cách tính | Thành tiền |
| :--- | :--- | ---: |
| Tiền phòng | Giá thuê trong hợp đồng | 2.500.000 đ |
| Điện | 92 kWh × 3.500 đ/kWh | 322.000 đ |
| Nước | 8 m³ × 20.000 đ/m³ | 160.000 đ |
| Rác | Phí cố định mỗi tháng | 30.000 đ |
| Internet | Phí cố định mỗi tháng | 70.000 đ |
| **Tổng cộng** | | **3.082.000 đ** |

Bấm **Xác nhận lập 1 hóa đơn**, chọn hóa đơn P103 và ghi nhận khoản thu **1.000.000 đ**. Kiểm tra phiếu thu vừa tạo và số tiền còn nợ **2.082.000 đ** trên hóa đơn P103.

### 2. Chuyển phiếu đặt cọc thành hợp đồng cho P104

Đăng nhập bằng `quanly01`, vào **Đặt cọc** và chọn phiếu P104 còn hạn. Bấm **Lập hợp đồng**, kiểm tra thông tin khách đại diện, tiền cọc và thời hạn thuê rồi lưu. Mở lại hợp đồng để kiểm tra khách thuê và đối chiếu trạng thái phòng đã chuyển từ giữ chỗ sang đang thuê.

### 3. Xử lý yêu cầu sửa chữa của khách P102

1. Dùng `khach102` gửi yêu cầu sửa chữa cho P102. Ghi lại nội dung để tìm đúng yêu cầu ở bước tiếp theo.
2. Đăng nhập bằng `quanly01`, làm mới dữ liệu, chọn yêu cầu, điền tên người sửa và nhập chi phí dự kiến **600.000 đ**. Vì số tiền vượt ngưỡng **500.000 đ**, bấm **Gửi chủ trọ duyệt chi phí**.
3. Dùng `chutro` duyệt chi phí. Quay lại tài khoản quản lý để xác nhận hoàn thành, sau đó kiểm tra trạng thái yêu cầu ở tài khoản khách thuê.

---

## 🛠️ XỬ LÝ SỰ CỐ VÀ SAO LƯU

| Hiện tượng | Cách xử lý |
| :--- | :--- |
| `ENOENT` hoặc không tìm thấy `.env.example` | Chạy `Get-ChildItem -Force`. Kiểm tra terminal đang ở thư mục chứa `package.json` và `.env.example`. |
| `ELOGIN` hoặc `Login failed for user` | Thử đăng nhập SSMS bằng **SQL Server Authentication** với đúng máy chủ, cổng, tên và mật khẩu trong `.env`. Kiểm tra quyền truy cập `Sunhouse`, lưu cấu hình rồi khởi động lại Node.js. |
| `ESOCKET` hoặc `ETIMEOUT` | Kiểm tra dịch vụ SQL Server, TCP/IP và `DB_PORT`. Với Docker, xem `docker compose logs db` và đợi SQL Server sẵn sàng. |
| Giao diện mở được nhưng không tải dữ liệu | Khởi động bằng `npm start` và mở địa chỉ của máy chủ Node.js. Mở trực tiếp `Frontend/index.html` sẽ bỏ qua máy chủ API. |

* **Sao lưu** – Chạy `npm run backup` bằng tài khoản có quyền sao lưu. Xem [hướng dẫn sao lưu và khôi phục](Database/README.md#sao-lưu-và-khôi-phục) để xác định vị trí tệp và cách phục hồi.
* **Khởi tạo dữ liệu riêng** – Đặt `DB_NAME` mới và `SUNHOUSE_INITIAL_PASSWORD` dài 8–128 ký tự trong `.env`. Dùng tài khoản SQL có quyền tạo cơ sở dữ liệu và chạy `npm run db:init -- --empty`. Xóa biến mật khẩu khởi tạo sau khi tạo xong, đăng nhập bằng `chutro` rồi khai báo dịch vụ **Điện**, **Nước**, các phí cố định, loại phòng và phòng.
* **Bảo mật** – Chỉ dùng tài khoản mẫu trên máy thử nghiệm. Khi triển khai với dữ liệu thật, dùng tài khoản SQL riêng với quyền phù hợp, cấu hình HTTPS, đặt `COOKIE_SECURE=true` và dùng chứng chỉ SQL hợp lệ với `DB_TRUST_CERT=false`. Giữ `.env` và các bản sao lưu chứa thông tin khách thuê ngoài Git.

---

*Đề tài được thực hiện trong khuôn khổ học phần Phân tích thiết kế hướng đối tượng, Khoa Công nghệ Thông tin, Trường Đại học Sư phạm TP. Hồ Chí Minh (HCMUE), học kỳ I năm học 2026–2027.*
