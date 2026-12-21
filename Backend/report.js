import { rows } from './db.js';
import { month, check, z } from './validation.js';

export async function monthlyReport(db, query) {
  const { tu, den } = z.object({ tu: month, den: month }).parse(query);
  const index = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
  check(tu <= den && index(den) - index(tu) < 120, 'Chọn khoảng thời gian hợp lệ, tối đa 120 tháng.', 400);
  return rows(
    db,
    `
    WITH Ky AS (
      SELECT CONVERT(date,@tu) d UNION ALL
      SELECT DATEADD(month,1,d) FROM Ky WHERE d<CONVERT(date,@den)
    ), HD AS (
      SELECT Nam,Thang,SUM(TongTien) tong,SUM(ConNo) conNo,SUM(TruCoc) truCoc
      FROM dbo.vw_CongNo GROUP BY Nam,Thang
    ), CS AS (
      SELECT Nam,Thang,SUM(CASE WHEN TenDV=N'Điện' THEN CAST(TieuThu AS bigint) ELSE 0 END) dien,
         SUM(CASE WHEN TenDV=N'Nước' THEN CAST(TieuThu AS bigint) ELSE 0 END) nuoc
      FROM dbo.vw_TieuThu GROUP BY Nam,Thang
    ), SC AS (
      SELECT YEAR(NgayHoanThanh) Nam,MONTH(NgayHoanThanh) Thang,SUM(ChiPhi) chiPhi
      FROM dbo.YEUCAUSUACHUA WHERE TrangThai='HoanThanh' GROUP BY YEAR(NgayHoanThanh),MONTH(NgayHoanThanh)
    )
    SELECT CONVERT(varchar(7),k.d,23) thang,ISNULL(i.tong,0) tong,ISNULL(t.DoanhThu,0) thucThu,
      ISNULL(i.truCoc,0) truCoc,ISNULL(i.conNo,0) conNo,ISNULL(c.dien,0) dien,ISNULL(c.nuoc,0) nuoc,ISNULL(s.chiPhi,0) suaChua
    FROM Ky k
    LEFT JOIN HD i ON i.Nam=YEAR(k.d) AND i.Thang=MONTH(k.d)
    LEFT JOIN dbo.vw_DoanhThu t ON t.Nam=YEAR(k.d) AND t.Thang=MONTH(k.d)
    LEFT JOIN CS c ON c.Nam=YEAR(k.d) AND c.Thang=MONTH(k.d)
    LEFT JOIN SC s ON s.Nam=YEAR(k.d) AND s.Thang=MONTH(k.d)
    ORDER BY k.d OPTION (MAXRECURSION 120)`,
    { tu: tu + '-01', den: den + '-01' },
  );
}
