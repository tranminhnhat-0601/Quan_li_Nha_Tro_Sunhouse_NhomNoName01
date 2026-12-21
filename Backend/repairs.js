import { one, rows, today } from './db.js';
import { z, id, text, money, note, check } from './validation.js';
import { approvalLimit } from './state.js';

export function repairs(op) {
  op(
    'yeu-cau',
    'guest',
    z.object({ hopDongId: id, moTa: text(500), mucDo: z.enum(['Thường', 'Khẩn']) }),
    async (db, v, u) => {
      const r = await one(
        db,
        `INSERT dbo.YEUCAUSUACHUA(MaPhong,MaKhach,NgayGui,MoTa,MucDo)
        OUTPUT inserted.MaYC id
        SELECT MaPhong,MaKhach,DATEADD(hour,7,GETUTCDATE()),@moTa,@md FROM dbo.HOPDONG
        WHERE MaHopDong=@hopDongId AND MaKhach=@k AND TrangThai='HieuLuc' AND NgayBatDau<=@ngay`,
        { ...v, k: u.khachId, ngay: today(), md: v.mucDo === 'Khẩn' ? 'Khan' : 'Thuong' },
      );
      check(r, 'Chỉ gửi yêu cầu cho phòng của bạn đang thuê.', 403);
      return r;
    },
  );
  op(
    'sua-chua',
    'staff',
    z.object({
      id,
      action: z.enum(['upd', 'send', 'done', 'ok', 'no']),
      nguoiSua: text(100),
      chiPhi: money,
      ghiChu: note(500),
    }),
    async (db, v, u) => {
      const y = await one(
        db,
        `SELECT TrangThai tt,DaDuyet cap,ChiPhi cp,LichSu ls FROM dbo.YEUCAUSUACHUA WHERE MaYC=@id`,
        { id: v.id },
      );
      check(y, 'Không tìm thấy yêu cầu.', 404);
      check(!['HoanThanh', 'KhongThucHien'].includes(y.tt), 'Yêu cầu đã đóng.');
      const decision = ['ok', 'no'].includes(v.action);
      check(!decision || u.vaiTro === 'ChuTro', 'Chỉ chủ trọ được duyệt chi phí.', 403);
      check(decision === (y.tt === 'ChoDuyet'), 'Yêu cầu không ở trạng thái phù hợp để xử lý.');
      if (decision) check(y.cp === v.chiPhi, 'Chi phí phải khớp đề nghị đã gửi.');
      const need = v.chiPhi > Math.max(approvalLimit, y.cap || 0);
      check(v.action !== 'send' || need, 'Chi phí này không cần gửi duyệt.');
      check(v.action !== 'done' || !need, 'Cần chủ trọ duyệt chi phí trước khi hoàn thành.');
      const tt = {
        ok: 'DangXuLy',
        no: 'KhongThucHien',
        send: 'ChoDuyet',
        upd: need ? 'ChoDuyet' : 'DangXuLy',
        done: 'HoanThanh',
      }[v.action];
      const ls = JSON.parse(y.ls);
      ls.push({
        luc: new Date().toISOString(),
        nguoi: u.ten,
        hanhDong: v.action,
        trangThai: tt,
        nguoiSua: v.nguoiSua,
        chiPhi: v.chiPhi,
        ghiChu: v.ghiChu,
      });
      await rows(
        db,
        `UPDATE dbo.YEUCAUSUACHUA SET TrangThai=@tt,MaND=@nd,NguoiSua=@nguoiSua,ChiPhi=@chiPhi,
       GhiChu=@ghiChu,NgayHoanThanh=@ngay,DaDuyet=@cap,LichSu=@ls WHERE MaYC=@id`,
        {
          ghiChu: null,
          ...v,
          nd: u.id,
          tt,
          ngay: tt === 'HoanThanh' ? today() : null,
          cap: v.action === 'ok' ? v.chiPhi : y.cap,
          ls: JSON.stringify(ls),
        },
      );
      return { trangThai: tt };
    },
  );
}
