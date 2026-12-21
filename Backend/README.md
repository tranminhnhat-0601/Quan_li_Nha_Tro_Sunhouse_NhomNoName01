# API Sunhouse

Ứng dụng phục vụ giao diện và API trên cùng địa chỉ. Xem [hướng dẫn chạy](../README.md) để cài đặt. Các yêu cầu POST dùng JSON, header `Content-Type: application/json` và `X-Sunhouse: 1`. Trình duyệt gửi cookie HttpOnly cùng nguồn sau khi đăng nhập. Máy chủ xác định vai trò từ tài khoản và kiểm tra trạng thái khóa trước khi thực hiện nghiệp vụ.

## Danh mục

Các đường dẫn dưới đây đều có tiền tố `/api`. “Nhân sự” bao gồm chủ trọ và quản lý. Khi thêm mới bỏ trường `id`, khi sửa gửi `id` cùng các trường của biểu mẫu. Số tiền truyền bằng số nguyên đồng, ngày theo `YYYY-MM-DD` và tháng theo `YYYY-MM`.

| UC | Phương thức và đường dẫn | Quyền | Dữ liệu gửi hoặc kết quả |
| --- | --- | --- | --- |
| Hạ tầng | GET /health | Công khai | Kiểm tra kết nối SQL và view phòng |
| 01 | POST /login | Công khai | tk, mk, ghiNho (boolean tùy chọn) |
| 01 | POST /logout | Đã đăng nhập | Gửi đối tượng rỗng để hủy phiên |
| 08, 14, 15 | GET /du-lieu | Đã đăng nhập | Dữ liệu giao diện được lọc theo quyền. Tra cứu, lọc và in tại giao diện |
| 02 | POST /loai-phong | Chủ trọ | ten, gia, dienTich, moTa |
| 02 | POST /phong | Chủ trọ | ten, tang, loaiId, trangThai, ghiChu |
| 02 | POST /phong/xoa, /loai-phong/xoa | Chủ trọ | id của mục chưa được tham chiếu |
| 03 | POST /dich-vu | Chủ trọ | ten, donVi, gia, ngay |
| 04 | POST /tai-khoan | Chủ trọ | tk, ten, mk, vaiTro, khachId, sdt, trangThai. Bỏ mk để giữ mật khẩu cũ khi sửa |
| 05 | GET /bao-cao?tu=2026-01&den=2026-06 | Chủ trọ | Mỗi dòng ứng với một tháng. Hỗ trợ tối đa 120 tháng mỗi lần |
| 06 | POST /khach | Nhân sự | hoTen, cccd, sdt, queQuan, ngaySinh, gioiTinh |
| 07 | POST /dat-coc | Nhân sự | phongId, khachId, ngayCoc, hetHan, soTien |
| 07 | POST /dat-coc/huy | Nhân sự | id phiếu đang hiệu lực |
| 09 | POST /hop-dong | Nhân sự | phongId, khachId hoặc khach, ngayBD, ngayKT, gia, coc, nguoiO là danh sách hồ sơ |
| 10 | POST /luu-tru | Nhân sự | id hợp đồng để xác nhận khai báo danh sách cư trú |
| 11 | POST /chi-so | Nhân sự | thang, chiSo là mảng gồm phongId, loai (dien hoặc nuoc), cu, moi, ghiChu |
| 12 | POST /hoa-don/xem-truoc | Nhân sự | thang. Trả về list, thieu, daLap và maXacNhan |
| 12 | POST /hoa-don | Nhân sự | thang và maXacNhan của bản xem trước. Từ chối nếu nội dung đã đổi |
| 13 | POST /phieu-thu | Nhân sự | hoaDonId dạng số, ngay, soTien, hinhThuc (Tiền mặt hoặc Chuyển khoản), ghiChu |
| 16 | POST /yeu-cau | Khách thuê | hopDongId của khách, moTa, mucDo (Thường hoặc Khẩn) |
| 17 | POST /sua-chua | Nhân sự | id, action (upd, send, done, ok, no), nguoiSua, chiPhi, ghiChu. Chỉ chủ trọ được ok hoặc no |
| 18–20 | POST /thanh-ly | Nhân sự | id hợp đồng, ngay, dien, nuoc, khauTru là mảng gồm ten và cp, cocHoan đã xem trước. Máy chủ tự tính lại số tiền |

## Gọi thử từ terminal Bash

Dùng tài khoản mẫu trên máy cục bộ. Đăng xuất sau khi thử. Tệp cookie tạm chỉ chứa mã phiên.

```sh
BASE=http://127.0.0.1:3000/api
SESSION=$(mktemp)
curl -sS -c "$SESSION" -H 'Content-Type: application/json' -H 'X-Sunhouse: 1' \
  -d '{"tk":"chutro","mk":"123456"}' "$BASE/login"
curl -sS -b "$SESSION" "$BASE/bao-cao?tu=2026-01&den=2026-06"
curl -sS -b "$SESSION" -H 'Content-Type: application/json' -H 'X-Sunhouse: 1' \
  -d '{}' "$BASE/logout"
```

Mã HTTP 400 báo sai định dạng, 401 yêu cầu đăng nhập, 403 báo thiếu quyền hoặc header, 404 báo không tìm thấy, 409 báo xung đột nghiệp vụ và 429 báo đăng nhập quá nhiều lần. Phản hồi lỗi có trường `error`. Máy chủ không gửi chuỗi kết nối hoặc nội dung băm mật khẩu về giao diện.

Các ví dụ gọi API có kiểm tra kết quả nằm trong [bộ kiểm thử tích hợp](../tests/sunhouse.test.js). Tệp `app.js` khai báo quyền, `state.js` giới hạn dữ liệu trả về và `db.js` quản lý giao dịch. Khi thay đổi quy tắc tính tiền, kiểm tra đồng thời các thủ tục trong [02_ViewProcTrigger.sql](../Database/02_ViewProcTrigger.sql).
