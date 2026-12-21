(function () {
  'use strict';

  /* ---------- tiện ích ---------- */
  const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) =>
    String(s == null ? '' : s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const money = (n) => Math.round(n || 0).toLocaleString('vi-VN');
  const vnd = (n) => money(n) + ' đ';
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const fmtD = (s) => {
    if (!s) return '';
    const [y, m, d] = s.split('-');
    return d + '/' + m + '/' + y;
  };
  const ym = (y, m) => y + '-' + pad(m);
  const curYM = () => today().slice(0, 7);
  const addM = (k, n) => {
    let [y, m] = k.split('-').map(Number);
    m += n;
    while (m < 1) {
      m += 12;
      y--;
    }
    while (m > 12) {
      m -= 12;
      y++;
    }
    return ym(y, m);
  };
  const fmtM = (k) => {
    const [y, m] = k.split('-');
    return 'Tháng ' + Number(m) + '/' + y;
  };
  const toNum = (v) => {
    const t = String(v ?? '').trim();
    if (!t) return 0;
    if (!/^-?(?:\d+|\d{1,3}(?:[., ]\d{3})+)$/.test(t)) return NaN;
    return Number(t.replace(/[., ]/g, ''));
  };
  const val = (id) => {
    const e = document.getElementById(id);
    return e ? e.value.trim() : '';
  };

  const stripAcc = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();

  let session = null,
    S = {},
    pending = false;
  async function api(path, data) {
    const resp = await fetch(
      '/api/' + path,
      data === undefined
        ? { cache: 'no-store' }
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Sunhouse': '1' },
            body: JSON.stringify(data),
          },
    );
    const result = await resp.json();
    if (!resp.ok) {
      if (resp.status === 401 && session) {
        session = null;
        S = {};
        closeModal();
        render();
      }
      throw Error(result.error || 'Không thể kết nối.');
    }
    return result;
  }
  async function refresh() {
    const data = await api('du-lieu');
    S = data;
    session = data.session;
  }
  async function write(path, data) {
    const result = await api(path, data);
    await refresh();
    return result;
  }
  async function guard(fn) {
    if (pending) return;
    pending = true;
    try {
      await fn();
    } catch (e) {
      const msg = $('#loginErr') || $('#msg') || $('#msg0');
      if (msg) msg.textContent = e.message;
      toast(e.message, true);
    } finally {
      pending = false;
    }
  }
  const printBtn = '<button class="btn out" data-act="print">In / lưu PDF</button>';
  const closeBtn = '<button class="btn out" data-act="close">Đóng</button>';
  const action = (key, label, id = '', cls = 'link') =>
    '<button class="' + cls + '" data-act="' + key + '" data-id="' + esc(id) + '">' + label + '</button>';
  const owner = () => session.vaiTro === 'ChuTro';
  const table = (headers, body) =>
    '<div class="tablewrap"><table><thead><tr>' +
    headers.map((x) => '<th>' + x + '</th>').join('') +
    '</tr></thead><tbody>' +
    (body || '<tr><td class="muted" colspan="' + headers.length + '">Không có dữ liệu.</td></tr>') +
    '</tbody></table></div>';
  /* ---------- truy vấn nghiệp vụ ---------- */
  const P = (id) => S.phong.find((x) => x.id === id),
    K = (id) => S.khach.find((x) => x.id === id),
    H = (id) => S.hopdong.find((x) => x.id === id),
    L = (id) => S.loai.find((x) => x.id === id);
  const hdLabel = (h) => 'HD-' + pad(h.id, 4);
  const hdActive = () => S.hopdong.filter((h) => h.trangThai === 'HieuLuc');

  const daThu = (id) => S.hoadon.find((i) => i.id === id)?.daThu || 0;
  const conNo = (i) => i.conNo;
  const ttHD = (i) => i.trangThai;
  const ttLabel = { ChuaThu: ['Chưa thu', 'bad'], MotPhan: ['Một phần', 'warn'], DaThu: ['Đã thu', 'ok'] };
  const phongLabel = {
    Trong: ['Trống', 'ok'],
    DaThue: ['Đã thuê', 'idle'],
    DaGiu: ['Đã giữ', 'warn'],
    NgungSD: ['Ngừng SD', 'bad'],
  };
  const ycLabel = {
    Moi: ['Mới', 'bad'],
    DangXuLy: ['Đang xử lý', 'info'],
    ChoDuyet: ['Chờ duyệt', 'warn'],
    HoanThanh: ['Hoàn thành', 'ok'],
    KhongThucHien: ['Không thực hiện', 'idle'],
  };
  const pill = (t, c) => '<span class="pill ' + c + '">' + esc(t) + '</span>';
  const khachOf = (h) => K(h.khachId);
  const hdOfPhong = (pid) => hdActive().find((h) => h.phongId === pid);
  const isOverdue = (inv) => conNo(inv) > 0 && inv.han < today();
  function readOf(pid, loai, m) {
    return S.chiso.find((c) => c.phongId === pid && c.loai === loai && c.thang === m);
  }
  function invMonthRevenue(m) {
    return S.phieuthu.filter((p) => p.ngay.slice(0, 7) === m).reduce((s, p) => s + p.soTien, 0);
  }

  /* ---------- giao diện chung ---------- */
  const root = document.getElementById('root');
  const NAV = [
    ['trang-chu', 'Trang chủ'],
    ['phong', 'Phòng & loại phòng'],
    ['khach', 'Khách thuê'],
    ['hop-dong', 'Hợp đồng'],
    ['dien-nuoc', 'Điện nước'],
    ['hoa-don', 'Hóa đơn & thu tiền'],
    ['sua-chua', 'Sửa chữa'],
    ['thanh-ly', 'Thanh lý'],
    ['dat-coc', 'Đặt cọc'],
    ['dich-vu', 'Dịch vụ'],
    ['tai-khoan', 'Tài khoản'],
    ['bao-cao', 'Báo cáo'],
  ];
  const TITLE = {
    'trang-chu': 'Trang chủ',
    phong: 'Quản lý phòng và loại phòng',
    khach: 'Khách thuê',
    'hop-dong': 'Lập hợp đồng thuê phòng',
    'dien-nuoc': 'Ghi chỉ số điện nước',
    'hoa-don': 'Lập hóa đơn và ghi nhận thanh toán',
    'sua-chua': 'Xử lý yêu cầu sửa chữa',
    'thanh-ly': 'Thanh lý hợp đồng và quyết toán tiền cọc',
    'dat-coc': 'Đặt cọc giữ phòng',
    'dich-vu': 'Dịch vụ và đơn giá',
    'tai-khoan': 'Tài khoản người dùng',
    'bao-cao': 'Báo cáo',
  };
  let page = 'trang-chu';
  const ui = {
    phong: { q: '', tt: '', loai: '', edit: null },
    khach: { q: '', edit: null },
    hd: { tab: 'lap', pre: null, nguoiO: [] },
    dn: { m: curYM() },
    hoadon: { m: addM(curYM(), -1), sel: null },
    sc: { f: 'open', sel: null },
    tl: { hd: '', kt: [] },
    bc: { m: curYM() },
  };
  let toastT;
  function toast(msg, err) {
    let t = $('.toast');
    if (t) t.remove();
    t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    clearTimeout(toastT);
    toastT = setTimeout(() => t.remove(), 3200);
  }
  function modal(html) {
    closeModal();
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = '<div class="box" role="dialog" aria-modal="true">' + html + '</div>';
    m.addEventListener('click', (e) => {
      if (e.target === m) closeModal();
    });
    document.body.appendChild(m);
    const f = m.querySelector('button,input');
    f && f.focus();
  }
  function closeModal() {
    const m = $('.modal');
    if (m) m.remove();
  }
  const field = (label, id, inner) =>
    '<div class="field"><label for="' + id + '">' + label + '</label>' + inner + '</div>';
  const inp = (id, v = '', extra = '') => '<input id="' + id + '" value="' + esc(v) + '" ' + extra + '>';
  const sel = (id, opts, cur, extra = '') =>
    '<select id="' +
    id +
    '" ' +
    extra +
    '>' +
    opts
      .map(
        (o) =>
          '<option value="' +
          esc(o[0]) +
          '"' +
          (String(o[0]) === String(cur) ? ' selected' : '') +
          '>' +
          esc(o[1]) +
          '</option>',
      )
      .join('') +
    '</select>';

  function go(p) {
    page = p;
    location.hash = p;
    document.body.classList.remove('navopen');
    render();
  }
  function render() {
    if (!session) {
      root.innerHTML = loginView();
      return;
    }
    if (session.vaiTro === 'KhachThue') {
      root.innerHTML = portalView();
      return;
    }
    const nav = NAV.filter((n) => !['bao-cao', 'dich-vu', 'tai-khoan'].includes(n[0]) || owner());
    if (!nav.find((n) => n[0] === page)) page = 'trang-chu';
    const pv = {
      'trang-chu': homeView,
      phong: roomView,
      khach: guestView,
      'hop-dong': contractView,
      'dien-nuoc': meterView,
      'hoa-don': invoiceView,
      'sua-chua': repairView,
      'thanh-ly': liquidView,
      'dat-coc': depositView,
      'dich-vu': serviceView,
      'tai-khoan': accountView,
      'bao-cao': reportView,
    }[page]();
    const role = { ChuTro: 'Chủ trọ', QuanLy: 'Người quản lý' }[session.vaiTro];
    root.innerHTML =
      '<div class="app"><aside class="side" aria-label="Menu chính"><div class="brand"><b>Sunhouse</b><span>Quản lý nhà trọ</span></div><nav class="nav">' +
      nav
        .map(
          (n) =>
            '<button data-act="nav" data-p="' +
            n[0] +
            '"' +
            (n[0] === page ? ' aria-current="page"' : '') +
            '>' +
            n[1] +
            '</button>',
        )
        .join('') +
      '</nav><div class="side-foot"><button data-act="theme">Đổi giao diện sáng/tối</button><button data-act="reload">Làm mới dữ liệu</button></div></aside>' +
      '<div class="main"><header class="top"><button class="btn out sm menu-btn" data-act="menu" aria-label="Mở menu">Menu</button><h1>' +
      TITLE[page] +
      '</h1><div class="who">' +
      role +
      ' – ' +
      esc(session.ten) +
      '<button data-act="logout">Đăng xuất</button></div></header><main class="content">' +
      pv +
      '</main></div></div>';
  }

  /* ---------- 1. Đăng nhập (UC01) ---------- */
  function loginView() {
    return (
      '<div class="login"><div class="card"><h1>☀ Sunhouse</h1><p class="sub">Hệ thống quản lý nhà trọ</p><form id="fLogin" data-form="login" autocomplete="off">' +
      field('Tên đăng nhập', 'tk', inp('tk', '', 'autocomplete="username"')) +
      field('Mật khẩu', 'mk', '<input id="mk" type="password" autocomplete="current-password">') +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ghinho" style="padding:0"> Ghi nhớ đăng nhập</label>' +
      '<button class="btn" type="submit">Đăng nhập</button><div id="loginErr" class="errmsg" role="alert"></div></form>' +
      '</div></div>'
    );
  }

  async function doLogin() {
    await api('login', { tk: val('tk'), mk: $('#mk').value, ghiNho: $('#ghinho').checked });
    await refresh();
    page = 'trang-chu';
    location.hash = '';
    render();
  }
  /* ---------- 2. Trang chủ ---------- */
  function homeView() {
    const n = S.phong.length,
      trong = S.phong.filter((p) => p.trangThai === 'Trong').length;
    const dt = invMonthRevenue(curYM());
    const quaHan = new Set(S.hoadon.filter(isOverdue).map((i) => H(i.hopDongId).phongId)).size;
    const ycMoi = S.yeucau.filter((y) => y.trangThai === 'Moi').length;
    const st = (a, b, c) =>
      '<div class="card stat"><span>' + a + '</span><b class="' + c + ' num">' + b + '</b></div>';
    return (
      '<div class="grid g4">' +
      st('Phòng trống', trong + ' / ' + n, 'c-ok') +
      st('Doanh thu ' + fmtM(curYM()).toLowerCase(), money(dt) + ' đ', 'c-acc') +
      st('Công nợ quá hạn', quaHan + ' phòng', 'c-bad') +
      st('Yêu cầu sửa chữa mới', ycMoi, 'c-warn') +
      '</div>' +
      '<div class="card"><h2>Sơ đồ phòng</h2><div class="rooms">' +
      S.phong
        .map(
          (p) =>
            '<button class="room ' +
            p.trangThai +
            '" data-act="roomgo" data-id="' +
            p.id +
            '">' +
            esc(p.ten) +
            '<small>' +
            phongLabel[p.trangThai][0] +
            '</small></button>',
        )
        .join('') +
      '</div>' +
      '<div class="legend">' +
      Object.keys(phongLabel)
        .map(
          (k) =>
            '<span><i style="background:var(--' +
            { Trong: 'ok', DaThue: 'idle', DaGiu: 'warn', NgungSD: 'bad' }[k] +
            ')"></i>' +
            phongLabel[k][0] +
            '</span>',
        )
        .join('') +
      '</div></div>' +
      '<div class="row"><button class="btn" data-act="nav" data-p="hop-dong">Lập hợp đồng</button><button class="btn" data-act="nav" data-p="dien-nuoc">Ghi điện nước</button><button class="btn" data-act="nav" data-p="hoa-don">Lập hóa đơn</button>' +
      (session.vaiTro === 'ChuTro'
        ? '<button class="btn out" data-act="nav" data-p="bao-cao">Xem báo cáo</button>'
        : '') +
      '</div>'
    );
  }

  /* ---------- 3. Phòng & loại phòng (UC02–UC04) ---------- */
  function roomView() {
    const u = ui.phong,
      q = stripAcc(u.q);
    const list = S.phong.filter(
      (p) =>
        (!q || stripAcc(p.ten).includes(q)) &&
        (!u.tt || p.trangThai === u.tt) &&
        (!u.loai || String(p.loaiId) === u.loai) &&
        (!u.tang || String(p.tang) === u.tang) &&
        (!u.min || L(p.loaiId).gia >= u.min) &&
        (!u.max || L(p.loaiId).gia <= u.max),
    );
    const e = u.edit,
      isNew = e && e.id == null;
    const form = e
      ? '<div class="card"><h2>' +
        (isNew ? 'Thêm phòng' : 'Thông tin phòng ' + esc(e.ten)) +
        '</h2><div class="row">' +
        field('Tên phòng', 'ep-ten', inp('ep-ten', e.ten || '')) +
        field('Tầng', 'ep-tang', inp('ep-tang', e.tang || 1, 'type="number" min="1" style="width:90px"')) +
        field(
          'Loại phòng',
          'ep-loai',
          sel(
            'ep-loai',
            S.loai.map((l) => [l.id, l.ten + ' – ' + money(l.gia)]),
            e.loaiId || S.loai[0]?.id,
          ),
        ) +
        field(
          'Trạng thái',
          'ep-tt',
          sel(
            'ep-tt',
            (e.id && ['DaThue', 'DaGiu'].includes(e.trangThai) ? [e.trangThai] : ['Trong', 'NgungSD']).map(
              (k) => [k, phongLabel[k][0]],
            ),
            e.trangThai || 'Trong',
            ['DaThue', 'DaGiu'].includes(e.trangThai) ? 'disabled' : '',
          ),
        ) +
        field('Ghi chú', 'ep-gc', inp('ep-gc', e.ghiChu || '')) +
        '</div><div class="row" style="margin-top:12px"><button class="btn ok" data-act="room-save">Lưu</button><button class="btn out" data-act="room-cancel">Hủy</button></div><div id="msg" class="errmsg" role="alert"></div></div>'
      : '';

    const loaiCard =
      '<div class="card"><h2>Loại phòng</h2>' +
      table(
        ['Loại', 'Diện tích', 'Giá thuê/tháng', 'Mô tả', ''],
        S.loai
          .map(
            (l) =>
              '<tr><td>' +
              esc(l.ten) +
              '</td><td>' +
              l.dienTich +
              ' m²</td><td>' +
              vnd(l.gia) +
              '</td><td>' +
              esc(l.moTa) +
              '</td><td>' +
              (owner()
                ? action('type-edit', 'Sửa', l.id) + ' ' + action('type-remove', 'Xóa', l.id, 'link bad')
                : '') +
              '</td></tr>',
          )
          .join(''),
      ) +
      (owner() ? '<p>' + action('type-edit', '+ Thêm loại phòng', '', 'btn out') + '</p>' : '') +
      '</div>';
    return (
      '<div class="row">' +
      field('Tìm theo tên phòng', 'fq', inp('fq', u.q, 'style="width:180px"')) +
      field(
        'Trạng thái',
        'ftt',
        sel(
          'ftt',
          [['', 'Tất cả trạng thái'], ...Object.keys(phongLabel).map((k) => [k, phongLabel[k][0]])],
          u.tt,
        ),
      ) +
      field(
        'Loại phòng',
        'fl',
        sel('fl', [['', 'Tất cả loại phòng'], ...S.loai.map((l) => [l.id, l.ten])], u.loai),
      ) +
      field(
        'Tầng',
        'ftang',
        sel(
          'ftang',
          [['', 'Tất cả'], ...Array.from(new Set(S.phong.map((p) => p.tang))).map((n) => [n, n])],
          u.tang,
        ),
      ) +
      field('Giá từ', 'fmin', inp('fmin', u.min || '', 'type="number" min="0" style="width:110px"')) +
      field('Giá đến', 'fmax', inp('fmax', u.max || '', 'type="number" min="0" style="width:110px"')) +
      action('filter', 'Lọc', '', 'btn out') +
      (owner() ? action('room-new', '+ Thêm phòng', '', 'btn') : '') +
      '</div>' +
      '<div class="tablewrap"><table><thead><tr><th>Mã</th><th>Tên phòng</th><th>Tầng</th><th>Loại phòng</th><th class="right">Giá thuê</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>' +
      (list
        .map((p) => {
          const l = L(p.loaiId);
          return (
            '<tr><td>' +
            p.id +
            '</td><td>' +
            esc(p.ten) +
            '</td><td>' +
            p.tang +
            '</td><td>' +
            esc(l.ten) +
            '</td><td class="right num">' +
            money(l.gia) +
            '</td><td>' +
            pill(...phongLabel[p.trangThai]) +
            '</td><td>' +
            (owner()
              ? action('room-edit', 'Sửa', p.id) +
                (['Trong', 'NgungSD'].includes(p.trangThai)
                  ? ' ' +
                    action('room-toggle', p.trangThai === 'Trong' ? 'Ngừng SD' : 'Mở lại', p.id) +
                    ' ' +
                    action('room-remove', 'Xóa', p.id, 'link bad')
                  : '')
              : p.trangThai === 'Trong'
                ? action('reserve', 'Giữ phòng', p.id)
                : '') +
            '</td></tr>'
          );
        })
        .join('') || '<tr><td colspan="7" class="muted">Không có phòng phù hợp.</td></tr>') +
      '</tbody></table></div>' +
      form +
      loaiCard
    );
  }

  async function roomSave() {
    await write('phong', {
      id: ui.phong.edit.id,
      ten: val('ep-ten'),
      tang: Number(val('ep-tang')),
      loaiId: Number(val('ep-loai')),
      trangThai: val('ep-tt'),
      ghiChu: val('ep-gc'),
    });
    ui.phong.edit = null;
    render();
    toast('Đã lưu phòng');
  }
  const roomsFor = (k) =>
    hdActive()
      .filter((h) => h.nguoiO.some((o) => o.khachId === k.id))
      .map((h) => P(h.phongId).ten)
      .join(', ');
  function guestView() {
    const u = ui.khach,
      q = stripAcc(u.q);
    const list = S.khach.filter(
      (k) =>
        !q ||
        stripAcc(k.hoTen).includes(q) ||
        k.cccd.includes(q) ||
        k.sdt.includes(q) ||
        stripAcc(roomsFor(k)).includes(q),
    );
    const e = u.edit;
    const form = e
      ? '<div class="card"><h2>' +
        (e.id == null ? 'Thêm khách thuê' : 'Sửa khách thuê') +
        '</h2><div class="row">' +
        field('Họ tên', 'ek-ten', inp('ek-ten', e.hoTen || '')) +
        field('CCCD (12 số)', 'ek-cccd', inp('ek-cccd', e.cccd || '', 'inputmode="numeric" maxlength="12"')) +
        field('Số điện thoại', 'ek-sdt', inp('ek-sdt', e.sdt || '')) +
        field('Quê quán', 'ek-que', inp('ek-que', e.queQuan || '')) +
        field('Ngày sinh', 'ek-ns', inp('ek-ns', e.ngaySinh || '', 'type="date"')) +
        field(
          'Giới tính',
          'ek-gt',
          sel(
            'ek-gt',
            ['', 'Nam', 'Nữ', 'Khác'].map((x) => [x, x || 'Chưa chọn']),
            e.gioiTinh,
          ),
        ) +
        '</div><div class="row" style="margin-top:12px"><button class="btn ok" data-act="guest-save">Lưu</button><button class="btn out" data-act="guest-cancel">Hủy</button></div><div id="msg" class="errmsg" role="alert"></div></div>'
      : '';
    return (
      '<div class="row">' +
      field('Tìm theo tên, phòng, CCCD, SĐT', 'kq', inp('kq', u.q, 'style="width:240px"')) +
      '<span style="flex:1"></span><button class="btn" data-act="guest-new">+ Thêm khách</button></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Họ tên</th><th>CCCD</th><th>SĐT</th><th>Quê quán</th><th>Phòng đang thuê</th><th></th></tr></thead><tbody>' +
      (list
        .map((k) => {
          return (
            '<tr><td>' +
            esc(k.hoTen) +
            '</td><td class="num">' +
            esc(k.cccd) +
            '</td><td class="num">' +
            esc(k.sdt) +
            '</td><td>' +
            esc(k.queQuan) +
            '</td><td>' +
            (roomsFor(k) ? esc(roomsFor(k)) : '<span class="muted">–</span>') +
            '</td><td><button class="link" data-act="guest-edit" data-id="' +
            k.id +
            '">Sửa</button></td></tr>'
          );
        })
        .join('') || '<tr><td colspan="6" class="muted">Không tìm thấy khách.</td></tr>') +
      '</tbody></table></div>' +
      form
    );
  }
  function validGuest(hoTen, cccd, exceptId) {
    if (!hoTen) return 'Vui lòng nhập họ tên.';
    if (!/^\d{12}$/.test(cccd)) return 'CCCD phải gồm đúng 12 chữ số (RB1).';
    if (S.khach.some((k) => k.cccd === cccd && k.id !== exceptId)) return 'CCCD đã tồn tại (RB1).';
    return '';
  }

  async function guestSave() {
    const id = ui.khach.edit.id,
      hoTen = val('ek-ten'),
      cccd = val('ek-cccd');
    const error = validGuest(hoTen, cccd, id);
    if (error) throw Error(error);
    await write('khach', {
      id,
      hoTen,
      cccd,
      sdt: val('ek-sdt'),
      queQuan: val('ek-que'),
      ngaySinh: val('ek-ns') || null,
      gioiTinh: val('ek-gt') || null,
    });
    ui.khach.edit = null;
    render();
    toast('Đã lưu khách thuê');
  }
  function contractView() {
    const u = ui.hd;
    const tabs =
      '<div class="row"><button class="btn ' +
      (u.tab === 'lap' ? '' : 'out') +
      '" data-act="hd-tab" data-t="lap">Lập hợp đồng mới</button><button class="btn ' +
      (u.tab === 'ds' ? '' : 'out') +
      '" data-act="hd-tab" data-t="ds">Danh sách hợp đồng</button></div>';
    if (u.tab === 'ds') {
      return (
        tabs +
        '<div class="tablewrap"><table><thead><tr><th>Mã</th><th>Phòng</th><th>Khách đại diện</th><th>Thời hạn</th><th class="right">Giá thuê</th><th class="right">Tiền cọc</th><th>Trạng thái</th></tr></thead><tbody>' +
        S.hopdong
          .slice()
          .sort((a, b) => b.id - a.id)
          .map(
            (h) =>
              '<tr><td>' +
              action('residence', hdLabel(h) + ' · Lưu trú', h.id) +
              '</td><td>' +
              esc(P(h.phongId).ten) +
              '</td><td>' +
              esc(K(h.khachId).hoTen) +
              '</td><td>' +
              fmtD(h.ngayBD) +
              ' – ' +
              fmtD(h.ngayKT) +
              '</td><td class="right num">' +
              money(h.gia) +
              '</td><td class="right num">' +
              money(h.coc) +
              '</td><td>' +
              pill(
                ...{
                  HieuLuc: ['Hiệu lực', 'ok'],
                  KetThuc: ['Kết thúc', 'idle'],
                  Huy: ['Hủy', 'idle'],
                  KetThucConNo: ['Kết thúc còn nợ', 'bad'],
                }[h.trangThai],
              ) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      );
    }
    const rooms = S.phong.filter((p) => p.trangThai === 'Trong' || p.trangThai === 'DaGiu');
    const first = u.pre && u.pre.phongId ? u.pre.phongId : rooms[0] && rooms[0].id;
    const start = today(),
      end = (() => {
        const d = new Date();
        d.setFullYear(d.getFullYear() + 1);
        d.setDate(d.getDate() - 1);
        return iso(d);
      })();
    return (
      tabs +
      '<div class="grid g2"><div class="card"><h2>1. Phòng thuê</h2>' +
      field(
        'Phòng trống / đã giữ',
        'h-phong',
        sel(
          'h-phong',
          rooms.map((p) => [
            p.id,
            p.ten +
              ' – ' +
              L(p.loaiId).ten +
              ' – ' +
              money(L(p.loaiId).gia) +
              ' đ' +
              (p.trangThai === 'DaGiu' ? ' (đã giữ)' : ''),
          ]),
          first,
        ),
      ) +
      '<p class="hint" id="h-phinfo"></p></div>' +
      '<div class="card"><h2>2. Khách đại diện</h2>' +
      field('Tìm theo CCCD / họ tên', 'h-find', inp('h-find', '', 'placeholder="079203004455"')) +
      '<p id="h-kinfo" class="hint">Nhập CCCD hoặc họ tên để chọn khách có sẵn. Nếu chưa có, điền thông tin bên dưới để tạo mới.</p>' +
      '<div class="row" id="h-new"><div class="field"><label for="h-ten">Họ tên (khách mới)</label>' +
      inp('h-ten', '') +
      '</div><div class="field"><label for="h-cccd">CCCD (khách mới)</label>' +
      inp('h-cccd', '', 'inputmode="numeric" maxlength="12"') +
      '</div><div class="field"><label for="h-sdt">SĐT</label>' +
      inp('h-sdt', '') +
      '</div><div class="field"><label for="h-que">Quê quán</label>' +
      inp('h-que', '') +
      '</div></div></div></div>' +
      '<div class="card"><h2>3. Điều khoản</h2><div class="row">' +
      field('Ngày bắt đầu', 'h-bd', inp('h-bd', start, 'type="date"')) +
      field('Ngày kết thúc', 'h-kt', inp('h-kt', end, 'type="date"')) +
      field('Giá thuê/tháng', 'h-gia', inp('h-gia', '', 'inputmode="numeric"')) +
      field('Tiền cọc', 'h-coc', inp('h-coc', '', 'inputmode="numeric"')) +
      '<span id="h-cocinfo" class="okmsg"></span></div></div>' +
      '<div class="card"><h2>4. Người ở cùng</h2><div class="tablewrap"><table><thead><tr><th>Họ tên</th><th>CCCD</th><th>Ngày vào</th><th>Quê quán</th><th></th></tr></thead><tbody id="h-nguoio"></tbody></table></div>' +
      '<div class="row" style="margin-top:10px">' +
      field('Họ tên', 'n-ten', inp('n-ten', '')) +
      field('CCCD', 'n-cccd', inp('n-cccd', '', 'inputmode="numeric" maxlength="12"')) +
      field('Quê quán', 'n-que', inp('n-que', '')) +
      '<button class="btn out" data-act="hd-addo">+ Thêm người ở</button></div></div>' +
      '<div class="row"><button class="btn ok" data-act="hd-save" data-print="0">Lưu hợp đồng</button><button class="btn" data-act="hd-save" data-print="1">Lưu &amp; xuất mẫu khai báo lưu trú</button><button class="btn out" data-act="hd-reset">Hủy</button></div><div id="msg" class="errmsg" role="alert"></div>'
    );
  }
  let hdSel = { khachId: null };
  function contractInit() {
    if (page !== 'hop-dong' || ui.hd.tab !== 'lap' || !$('#h-phong')) return;
    hdSel.khachId = null;
    paintNguoiO();
    phongChanged();
  }
  function phongChanged() {
    const p = P(toNum(val('h-phong')));
    if (!p) {
      return;
    }
    const l = L(p.loaiId);
    $('#h-gia').value = money(l.gia);
    const pc = S.phieucoc.find((c) => c.phongId === p.id && c.trangThai === 'ConGiu');
    if (p.trangThai === 'DaGiu' && pc) {
      const k = K(pc.khachId);
      $('#h-phinfo').textContent = 'Tầng ' + p.tang + ' · đang được giữ cho ' + k.hoTen;
      $('#h-gia').value = money(pc.soTien);
      $('#h-coc').value = money(pc.soTien);
      $('#h-cocinfo').textContent = 'đã có phiếu cọc';
      $('#h-find').value = k.cccd;
      khachFind();
    } else {
      $('#h-find').value = '';
      khachFind();
      $('#h-phinfo').textContent = 'Tầng ' + p.tang + ' · ' + l.ten;
      $('#h-coc').value = money(l.gia);
      $('#h-cocinfo').textContent = '';
    }
  }
  function khachFind() {
    const q = stripAcc(val('h-find')),
      info = $('#h-kinfo');
    hdSel.khachId = null;
    if (!q) {
      info.textContent = 'Nhập CCCD hoặc họ tên để chọn khách có sẵn.';
      info.className = 'hint';
      return;
    }
    const f = S.khach.filter((k) => k.cccd.includes(q) || stripAcc(k.hoTen).includes(q));
    if (f.length === 1) {
      hdSel.khachId = f[0].id;
      info.className = 'okmsg';
      info.textContent = '✓ ' + f[0].hoTen + ' · ' + f[0].sdt + ' · ' + f[0].queQuan;
    } else if (f.length > 1) {
      info.className = 'hint';
      info.textContent =
        'Có ' +
        f.length +
        ' khách phù hợp, hãy nhập rõ hơn: ' +
        f
          .slice(0, 4)
          .map((k) => k.hoTen)
          .join(', ');
    } else {
      info.className = 'hint';
      info.textContent = 'Chưa có khách này. Điền thông tin khách mới bên dưới.';
    }
  }
  function paintNguoiO() {
    const b = $('#h-nguoio');
    if (!b) return;
    b.innerHTML =
      ui.hd.nguoiO
        .map(
          (n, i) =>
            '<tr><td>' +
            esc(n.hoTen) +
            '</td><td class="num">' +
            esc(n.cccd) +
            '</td><td>' +
            fmtD(n.ngayVao) +
            '</td><td>' +
            esc(n.queQuan) +
            '</td><td><button class="link" data-act="hd-delo" data-i="' +
            i +
            '">Xóa</button></td></tr>',
        )
        .join('') ||
      '<tr><td colspan="5" class="muted">Chưa có người ở cùng. Khách đại diện được ghi tự động.</td></tr>';
  }

  async function hdSave(print) {
    const khachId = hdSel.khachId;
    const khach = khachId
      ? null
      : { hoTen: val('h-ten'), cccd: val('h-cccd'), sdt: val('h-sdt'), queQuan: val('h-que') };
    const { id } = await write('hop-dong', {
      phongId: Number(val('h-phong')),
      khachId,
      khach,
      ngayBD: val('h-bd'),
      ngayKT: val('h-kt') || null,
      gia: toNum(val('h-gia')),
      coc: toNum(val('h-coc')),
      nguoiO: ui.hd.nguoiO,
    });
    ui.hd = { tab: 'ds', pre: null, nguoiO: [] };
    render();
    toast('Đã lập hợp đồng ' + hdLabel(H(id)));
    if (print) showResidence(H(id));
  }
  function showResidence(hd) {
    if (hd.nguoiO.some((n) => !n.queQuan))
      throw Error('Hãy bổ sung quê quán trong hồ sơ khách thuê để xuất mẫu.');
    const p = P(hd.phongId);
    const txt =
      'MẪU KHAI BÁO LƯU TRÚ\nNhà trọ Sunhouse – Phòng ' +
      p.ten +
      ' (tầng ' +
      p.tang +
      ')\nHợp đồng: ' +
      hdLabel(hd) +
      ' · từ ' +
      fmtD(hd.ngayBD) +
      ' đến ' +
      fmtD(hd.ngayKT) +
      '\n\n' +
      hd.nguoiO
        .map(
          (n, i) =>
            i +
            1 +
            '. ' +
            n.hoTen +
            ' – CCCD ' +
            n.cccd +
            ' – Quê quán: ' +
            n.queQuan +
            ' – Ngày vào: ' +
            fmtD(n.ngayVao) +
            (n.daiDien ? ' (đại diện)' : '') +
            (n.ngayKhaiBao ? ' · Đã khai báo ' + fmtD(n.ngayKhaiBao) : ''),
        )
        .join('\n');
    modal(
      '<h2>Mẫu khai báo lưu trú</h2><pre id="resTxt">' +
        esc(txt) +
        '</pre><div class="row" style="margin-top:12px">' +
        printBtn +
        (hd.nguoiO.some((n) => !n.ngayKhaiBao)
          ? action('declare', 'Xác nhận đã khai báo', hd.id, 'btn ok')
          : '') +
        '<button class="btn" data-act="copy" data-src="resTxt">Sao chép nội dung</button><button class="btn out" data-act="close">Đóng</button></div>',
    );
  }

  /* ---------- 6. Điện nước (UC11) ---------- */
  function meterView() {
    const m = ui.dn.m,
      prev = addM(m, -1);
    const act = hdActive().filter((h) => h.ngayBD.slice(0, 7) <= m);
    const rows = act
      .map((h) => {
        const p = P(h.phongId);
        const d = readOf(p.id, 'dien', m),
          n = readOf(p.id, 'nuoc', m);
        const dpPrev = readOf(p.id, 'dien', prev),
          npPrev = readOf(p.id, 'nuoc', prev);
        const dCu = d ? d.cu : dpPrev ? dpPrev.moi : 0,
          nCu = n ? n.cu : npPrev ? npPrev.moi : 0;
        return {
          p,
          h,
          dCu,
          nCu,
          dMoi: d ? d.moi : '',
          nMoi: n ? n.moi : '',
          gc: (d && d.ghiChu) || '',
          locked: S.hoadon.some((i) => H(i.hopDongId).phongId === p.id && i.thang === m),
        };
      })
      .sort((a, b) => a.p.ten.localeCompare(b.p.ten));
    return (
      '<div class="row">' +
      field('Tháng', 'dn-m', sel('dn-m', monthOpts(), m)) +
      '<button class="btn out" data-act="dn-reload">Tải lại chỉ số cũ</button><span style="flex:1"></span><button class="btn ok" data-act="dn-save">Lưu tất cả</button></div>' +
      '<div class="tablewrap"><table><thead><tr><th>Phòng</th><th class="right">Điện cũ</th><th>Điện mới</th><th class="right">Tiêu thụ (kWh)</th><th class="right">Nước cũ</th><th>Nước mới</th><th class="right">Tiêu thụ (m³)</th><th>Ghi chú</th></tr></thead><tbody id="dn-body">' +
      (rows
        .map(
          (r) =>
            '<tr data-p="' +
            r.p.id +
            '" data-locked="' +
            r.locked +
            '"><td>' +
            esc(r.p.ten) +
            (r.locked ? ' · đã lập' : '') +
            '</td><td class="right num"><input class="dcu" value="' +
            r.dCu +
            '" style="width:80px;text-align:right"></td><td><input class="dmoi" inputmode="numeric" value="' +
            r.dMoi +
            '" style="width:90px"></td><td class="right num dtt"></td>' +
            '<td class="right num"><input class="ncu" value="' +
            r.nCu +
            '" style="width:80px;text-align:right"></td><td><input class="nmoi" inputmode="numeric" value="' +
            r.nMoi +
            '" style="width:90px"></td><td class="right num ntt"></td><td class="gc"><input class="gcin" value="' +
            esc(r.gc) +
            '"></td></tr>',
        )
        .join('') ||
        '<tr><td colspan="8" class="muted">Chưa có phòng nào đang có hợp đồng hiệu lực.</td></tr>') +
      '</tbody></table></div>' +
      '<p class="hint">Chỉ hiển thị các phòng đang có hợp đồng hiệu lực. Chỉ số cũ lấy từ chỉ số mới của tháng trước (RB7). Nếu thay đồng hồ, sửa chỉ số cũ về 0 và ghi chú “thay đồng hồ”.</p><div id="msg" class="errmsg" role="alert"></div>'
    );
  }
  function monthOpts() {
    const c = curYM(),
      a = [];
    for (
      let k = -Math.max(
        8,
        ...(S.hoadon || []).map(
          (i) =>
            (+c.slice(0, 4) - Number(i.thang.slice(0, 4))) * 12 +
            Number(c.slice(5)) -
            Number(i.thang.slice(5)),
        ),
      );
      k <= 1;
      k++
    ) {
      const m = addM(c, k);
      a.push([m, fmtM(m)]);
    }
    return a;
  }
  function meterCalc() {
    $$('#dn-body tr[data-locked=true] input').forEach((x) => (x.disabled = true));
    let bad = 0;
    $$('#dn-body tr[data-p]').forEach((tr) => {
      const g = (c) => tr.querySelector(c).value,
        dc = toNum(g('.dcu')),
        nc = toNum(g('.ncu')),
        dmS = g('.dmoi').trim(),
        nmS = g('.nmoi').trim();
      const dm = toNum(dmS),
        nm = toNum(nmS),
        gc = g('.gcin').trim();
      const dBad = dmS !== '' && dm < dc,
        nBad = nmS !== '' && nm < nc;
      tr.querySelector('.dtt').textContent = dmS === '' ? '' : dm - dc;
      tr.querySelector('.ntt').textContent = nmS === '' ? '' : nm - nc;
      tr.querySelector('.dmoi').classList.toggle('bad', dBad);
      tr.querySelector('.nmoi').classList.toggle('bad', nBad);
      const w = dBad || nBad;
      tr.classList.toggle('err', w);
      tr.querySelector('.gc').dataset.w = w ? '1' : '';
      if (w) {
        bad++;
        if (!tr.querySelector('.warn'))
          tr.querySelector('.gc').insertAdjacentHTML(
            'beforeend',
            '<div class="errmsg warn">⚠ Chỉ số mới nhỏ hơn chỉ số cũ</div>',
          );
      } else {
        const x = tr.querySelector('.warn');
        x && x.remove();
      }
    });
    return bad;
  }

  async function meterSave() {
    if (meterCalc()) throw Error('Hãy sửa các chỉ số không hợp lệ.');
    const thang = ui.dn.m,
      chiSo = [];
    for (const tr of $$('#dn-body tr[data-locked=false]')) {
      const phongId = Number(tr.dataset.p),
        get = (c) => tr.querySelector(c).value.trim();
      for (const [loai, prefix] of [
        ['dien', '.d'],
        ['nuoc', '.n'],
      ]) {
        if (!get(prefix + 'moi')) continue;
        if (!get(prefix + 'cu')) throw Error('Vui lòng điền chỉ số cũ.');
        const cu = Number(get(prefix + 'cu')),
          moi = Number(get(prefix + 'moi')),
          ghiChu = get('.gcin');
        const r = readOf(phongId, loai, thang);
        if (!r || r.cu !== cu || r.moi !== moi || (r.ghiChu || '') !== ghiChu)
          chiSo.push({ phongId, loai, cu, moi, ghiChu });
      }
    }
    if (!chiSo.length) return toast('Không có thay đổi để lưu');
    await write('chi-so', { thang, chiSo });
    render();
    toast('Đã lưu ' + chiSo.length + ' chỉ số');
  }
  function invoiceView() {
    const u = ui.hoadon,
      m = u.m;
    const list = S.hoadon
      .filter(
        (i) =>
          i.thang === m &&
          (!u.room || String(H(i.hopDongId).phongId) === u.room) &&
          (!u.tt || i.trangThai === u.tt),
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    if (u.sel && !list.find((i) => i.id === u.sel)) u.sel = null;
    const sel0 = list.find((i) => i.id === u.sel);
    const detail = sel0
      ? '<div class="card"><h2>Hóa đơn ' +
        sel0.id +
        ' – ' +
        esc(P(H(sel0.hopDongId).phongId).ten) +
        ' – T' +
        Number(m.slice(5)) +
        '/' +
        m.slice(0, 4) +
        '</h2><div class="tablewrap"><table><thead><tr><th>Khoản mục</th><th class="right">SL</th><th class="right">Đơn giá</th><th class="right">Thành tiền</th></tr></thead><tbody>' +
        sel0.lines
          .map(
            (l) =>
              '<tr><td>' +
              esc(l.ten) +
              '</td><td class="right num">' +
              l.sl +
              '</td><td class="right num">' +
              money(l.dg) +
              '</td><td class="right num">' +
              money(l.sl * l.dg) +
              '</td></tr>',
          )
          .join('') +
        '<tr class="total"><td colspan="3">Tổng cộng</td><td class="right num">' +
        money(sel0.tong) +
        '</td></tr></tbody></table></div>' +
        '<p class="hint">Đã thu ' +
        money(daThu(sel0.id)) +
        ' đ · trừ cọc ' +
        money(sel0.truCoc) +
        ' đ · còn nợ ' +
        money(conNo(sel0)) +
        ' đ · hạn đóng ' +
        fmtD(sel0.han) +
        '</p></div>'
      : '<div class="card"><h2>Chi tiết hóa đơn</h2><p class="muted">Chọn một hóa đơn trong danh sách.</p></div>';
    const pay = sel0
      ? '<div class="card"><h2>Ghi nhận thanh toán – ' +
        sel0.id +
        '</h2><div class="row">' +
        field('Ngày thu', 'pt-ngay', inp('pt-ngay', today(), 'type="date"')) +
        field('Số tiền', 'pt-tien', inp('pt-tien', money(conNo(sel0)), 'inputmode="numeric"')) +
        field(
          'Hình thức',
          'pt-ht',
          sel(
            'pt-ht',
            [
              ['Tiền mặt', 'Tiền mặt'],
              ['Chuyển khoản', 'Chuyển khoản'],
            ],
            'Chuyển khoản',
          ),
        ) +
        field('Ghi chú', 'pt-gc', inp('pt-gc', '')) +
        '</div><div class="row" style="margin-top:12px"><button class="btn ok" data-act="pay" ' +
        (conNo(sel0) <= 0 ? 'disabled' : '') +
        '>Ghi nhận &amp; in biên nhận</button></div><div id="msg" class="errmsg" role="alert"></div></div>'
      : '';
    const phieu = sel0 ? S.phieuthu.filter((p) => p.hoaDonId === sel0.id) : [];
    return (
      '<div class="row">' +
      field('Tháng', 'hd-m', sel('hd-m', monthOpts(), m)) +
      field(
        'Phòng',
        'inv-room',
        sel('inv-room', [['', 'Tất cả'], ...S.phong.map((p) => [p.id, p.ten])], u.room),
      ) +
      field(
        'Trạng thái',
        'inv-tt',
        sel('inv-tt', [['', 'Tất cả'], ...Object.keys(ttLabel).map((k) => [k, ttLabel[k][0]])], u.tt),
      ) +
      '<button class="btn" data-act="inv-make">Lập hóa đơn cả tháng</button><button class="btn out" data-act="debt">Xem công nợ</button></div><div id="msg0" class="errmsg" role="alert"></div>' +
      '<div class="grid g2" style="align-items:start"><div class="tablewrap"><table><thead><tr><th>Hóa đơn</th><th>Phòng</th><th>Khách</th><th class="right">Tổng tiền</th><th class="right">Còn nợ</th><th>Trạng thái</th></tr></thead><tbody>' +
      (list
        .map((i) => {
          const h = H(i.hopDongId);
          return (
            '<tr class="click' +
            (i.id === u.sel ? ' sel' : '') +
            '" data-act="inv-sel" data-id="' +
            i.id +
            '"><td>' +
            i.id +
            '</td><td>' +
            esc(P(h.phongId).ten) +
            '</td><td>' +
            esc(K(h.khachId).hoTen) +
            '</td><td class="right num">' +
            money(i.tong) +
            '</td><td class="right num">' +
            money(conNo(i)) +
            '</td><td>' +
            pill(...ttLabel[ttHD(i)]) +
            '</td></tr>'
          );
        })
        .join('') ||
        '<tr><td colspan="6" class="muted">Chưa có hóa đơn tháng này. Bấm “Lập hóa đơn cả tháng”.</td></tr>') +
      '</tbody></table></div>' +
      detail +
      '</div>' +
      pay +
      (phieu.length
        ? '<div class="card"><h2>Phiếu thu của ' +
          sel0.id +
          '</h2><div class="tablewrap"><table><thead><tr><th>Ngày</th><th class="right">Số tiền</th><th>Hình thức</th><th>Ghi chú</th></tr></thead><tbody>' +
          phieu
            .map(
              (p) =>
                '<tr><td>' +
                fmtD(p.ngay) +
                '</td><td class="right num">' +
                money(p.soTien) +
                '</td><td>' +
                esc(p.hinhThuc) +
                '</td><td>' +
                esc(p.ghiChu) +
                ' ' +
                action('receipt', 'In', p.id) +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table></div></div>'
        : '')
    );
  }

  let preview = null;
  async function invMake() {
    preview = await api('hoa-don/xem-truoc', { thang: ui.hoadon.m });
    const { list, thieu, daLap } = preview;
    modal(
      '<h2>Xem trước hóa đơn · ' +
        fmtM(preview.thang) +
        '</h2>' +
        table(
          ['Phòng', 'Chi tiết', 'Tổng'],
          list
            .map(
              (i) =>
                '<tr><td>' +
                esc(i.phong) +
                '</td><td>' +
                i.lines.map((l) => esc(l.ten) + ' · ' + l.sl + ' × ' + money(l.dg)).join('<br>') +
                '</td><td>' +
                vnd(i.tong) +
                '</td></tr>',
            )
            .join(''),
        ) +
        '<p>' +
        daLap.length +
        ' phòng đã có hóa đơn. ' +
        (thieu.length ? 'Thiếu chỉ số hoặc đơn giá: ' + esc(thieu.join(', ')) : '') +
        '</p><div class="row">' +
        (list.length ? action('issue', 'Xác nhận lập ' + list.length + ' hóa đơn', '', 'btn ok') : '') +
        closeBtn +
        '</div>',
    );
  }
  async function pay() {
    const r = await write('phieu-thu', {
      hoaDonId: Number(ui.hoadon.sel.slice(3)),
      ngay: val('pt-ngay'),
      soTien: toNum(val('pt-tien')),
      hinhThuc: val('pt-ht'),
      ghiChu: val('pt-gc'),
    });
    render();
    receipt(r.id);
  }
  function receipt(id) {
    const p = S.phieuthu.find((x) => x.id === id),
      i = S.hoadon.find((x) => x.id === p.hoaDonId),
      h = H(i.hopDongId);
    const txt = [
      'NHÀ TRỌ SUNHOUSE – BIÊN NHẬN THU TIỀN',
      'Số phiếu PT-' + pad(p.id, 4) + ' · Ngày ' + fmtD(p.ngay),
      'Phòng ' + P(h.phongId).ten + ' · Khách ' + K(h.khachId).hoTen,
      'Hóa đơn ' + i.id + ' · ' + fmtM(i.thang),
      'Số tiền ' + vnd(p.soTien) + ' · ' + p.hinhThuc,
      'Ghi chú ' + (p.ghiChu || '–'),
      'Còn nợ hiện tại ' + vnd(i.conNo),
      '',
      'Người nộp                         Người thu',
    ].join('\n');
    modal(
      '<h2>Biên nhận thanh toán</h2><pre id="bn">' +
        esc(txt) +
        '</pre><div class="row">' +
        printBtn +
        '<button class="btn" data-act="copy" data-src="bn">Sao chép</button>' +
        closeBtn +
        '</div>',
    );
  }
  function debtModal() {
    const rows = S.hoadon
      .filter(
        (i) =>
          conNo(i) > 0 &&
          (!ui.hoadon.room || String(H(i.hopDongId).phongId) === ui.hoadon.room) &&
          (!ui.hoadon.debtMonth || i.thang === ui.hoadon.m),
      )
      .sort((a, b) => a.han.localeCompare(b.han));
    const tot = rows.reduce((s, i) => s + conNo(i), 0);
    modal(
      '<h2>Công nợ khách thuê</h2>' +
        printBtn +
        action(
          'debt-filter',
          ui.hoadon.debtMonth ? 'Xem tất cả kỳ' : 'Chỉ ' + fmtM(ui.hoadon.m),
          '',
          'btn out',
        ) +
        '<div class="tablewrap"><table><thead><tr><th>Phòng</th><th>Hóa đơn</th><th>Hạn</th><th class="right">Còn nợ</th><th></th></tr></thead><tbody>' +
        (rows
          .map(
            (i) =>
              '<tr><td>' +
              esc(P(H(i.hopDongId).phongId).ten) +
              '</td><td>' +
              i.id +
              '</td><td>' +
              fmtD(i.han) +
              '</td><td class="right num">' +
              money(conNo(i)) +
              '</td><td>' +
              (isOverdue(i) ? pill('Quá hạn ' + i.quaHan + ' ngày', 'bad') : '') +
              '</td></tr>',
          )
          .join('') || '<tr><td colspan="5" class="muted">Không có công nợ.</td></tr>') +
        '<tr class="total"><td colspan="3">Tổng công nợ</td><td class="right num">' +
        money(tot) +
        '</td><td></td></tr></tbody></table></div><div class="row" style="margin-top:12px"><button class="btn out" data-act="close">Đóng</button></div>',
    );
  }

  /* ---------- 8. Sửa chữa (UC17) ---------- */
  function repairView() {
    const u = ui.sc;
    const f = {
      open: ['Mới & đang xử lý', (y) => ['Moi', 'DangXuLy', 'ChoDuyet'].includes(y.trangThai)],
      all: ['Tất cả', () => true],
      done: ['Đã đóng', (y) => ['HoanThanh', 'KhongThucHien'].includes(y.trangThai)],
    };
    const list = S.yeucau.filter(f[u.f][1]).sort((a, b) => b.id - a.id);
    const y = S.yeucau.find((x) => x.id === u.sel);
    const closed = y && ['HoanThanh', 'KhongThucHien'].includes(y.trangThai);
    const detail = y
      ? '<div class="card"><h2>Chi tiết yêu cầu YC-' +
        y.id +
        ' – ' +
        esc(P(y.phongId).ten) +
        ' – gửi ' +
        fmtD(y.ngayGui.slice(0, 10)) +
        ' ' +
        y.ngayGui.slice(11) +
        '</h2><p>' +
        esc(y.moTa) +
        ' · ' +
        pill(...ycLabel[y.trangThai]) +
        '</p><div class="row">' +
        field(
          'Người sửa',
          'sc-ng',
          sel(
            'sc-ng',
            ['Anh Tâm', 'Thợ điện lạnh', 'Thợ ngoài – anh Tâm', 'Chị Hoa (tạp vụ)']
              .map((x) => [x, x])
              .concat(
                y.nguoiSua &&
                  !['Anh Tâm', 'Thợ điện lạnh', 'Thợ ngoài – anh Tâm', 'Chị Hoa (tạp vụ)'].includes(
                    y.nguoiSua,
                  )
                  ? [[y.nguoiSua, y.nguoiSua]]
                  : [],
              ),
            y.nguoiSua || 'Anh Tâm',
            closed ? 'disabled' : '',
          ),
        ) +
        field(
          'Chi phí dự kiến / thực tế',
          'sc-cp',
          inp('sc-cp', money(y.chiPhi), 'inputmode="numeric" ' + (closed ? 'disabled' : '')),
        ) +
        '</div>' +
        '<div class="field" style="margin-top:10px"><label for="sc-gc">Ghi chú kiểm tra tại phòng</label><textarea id="sc-gc" ' +
        (closed ? 'disabled' : '') +
        '>' +
        esc(y.ghiChu) +
        '</textarea></div>' +
        '<div class="row" style="margin-top:12px">' +
        ((closed
          ? '<span class="muted">Yêu cầu đã đóng.</span>'
          : y.trangThai === 'ChoDuyet'
            ? session.vaiTro === 'ChuTro'
              ? '<button class="btn ok" data-act="sc-ok">Duyệt chi phí</button><button class="btn danger" data-act="sc-no">Từ chối</button>'
              : '<span class="muted">Đang chờ chủ trọ duyệt chi phí ' + money(y.chiPhi) + ' đ.</span>'
            : '<button class="btn" data-act="sc-upd">Cập nhật tiến độ</button><button class="btn out" data-act="sc-send">Gửi chủ trọ duyệt chi phí</button><button class="btn ok" data-act="sc-done">Hoàn thành</button>') +
          (y.lichSu.length
            ? '<details><summary>Lịch sử xử lý</summary>' +
              y.lichSu
                .map(
                  (r) =>
                    '<p>' +
                    esc(
                      new Date(r.luc).toLocaleString('vi-VN') +
                        ' · ' +
                        r.nguoi +
                        ' · ' +
                        ycLabel[r.trangThai][0] +
                        ' · ' +
                        r.nguoiSua +
                        ' · ' +
                        vnd(r.chiPhi) +
                        ' · ' +
                        (r.ghiChu || ''),
                    ) +
                    '</p>',
                )
                .join('') +
              '</details>'
            : '')) +
        '</div><div id="msg" class="errmsg" role="alert"></div><p class="hint">Chi phí vượt ' +
        money(S.meta.mucDuyet) +
        ' đ cần chủ trọ duyệt trước khi sửa.</p></div>'
      : '';
    return (
      '<div class="row">' +
      field(
        'Trạng thái',
        'sc-f',
        sel(
          'sc-f',
          Object.keys(f).map((k) => [k, f[k][0]]),
          u.f,
        ),
      ) +
      '</div>' +
      '<div class="tablewrap"><table><thead><tr><th>Mã</th><th>Phòng</th><th>Khách gửi</th><th>Mô tả</th><th>Mức độ</th><th>Trạng thái</th></tr></thead><tbody>' +
      (list
        .map(
          (x) =>
            '<tr class="click' +
            (x.id === u.sel ? ' sel' : '') +
            '" data-act="sc-sel" data-id="' +
            x.id +
            '"><td>YC-' +
            x.id +
            '</td><td>' +
            esc(P(x.phongId).ten) +
            '</td><td>' +
            esc(K(x.khachId).hoTen) +
            '</td><td>' +
            esc(x.moTa) +
            '</td><td>' +
            (x.mucDo === 'Khẩn' ? pill('Khẩn', 'bad') : 'Thường') +
            '</td><td>' +
            pill(...ycLabel[x.trangThai]) +
            '</td></tr>',
        )
        .join('') || '<tr><td colspan="6" class="muted">Không có yêu cầu.</td></tr>') +
      '</tbody></table></div>' +
      detail
    );
  }

  async function scApply(action) {
    const r = await write('sua-chua', {
      id: ui.sc.sel,
      action,
      nguoiSua: val('sc-ng'),
      chiPhi: toNum(val('sc-cp')),
      ghiChu: val('sc-gc'),
    });
    render();
    toast(ycLabel[r.trangThai][0]);
  }
  function liquidView() {
    const u = ui.tl,
      act = hdActive();
    if (!act.some((h) => String(h.id) === u.hd) && act[0]) u.hd = String(act[0].id);
    const h = act.find((x) => String(x.id) === u.hd);
    if (!h)
      return (
        '<div class="card"><p class="muted">Không có hợp đồng nào đang hiệu lực để thanh lý.</p></div>' +
        (S.bienban.length ? bbList() : '')
      );
    const p = P(h.phongId),
      dLast = lastRead(p.id, 'dien'),
      nLast = lastRead(p.id, 'nuoc');
    return (
      '<div class="card"><h2>Hợp đồng</h2>' +
      field(
        'Chọn hợp đồng',
        'tl-hd',
        sel(
          'tl-hd',
          act.map((x) => [
            x.id,
            hdLabel(x) +
              ' – ' +
              P(x.phongId).ten +
              ' – ' +
              K(x.khachId).hoTen +
              ' (' +
              fmtD(x.ngayBD) +
              ' – ' +
              fmtD(x.ngayKT) +
              ')',
          ]),
          u.hd,
          'style="width:100%"',
        ),
      ) +
      '<div class="row" style="margin-top:10px">' +
      field('Ngày trả phòng', 'tl-ngay', inp('tl-ngay', u.ngay || today(), 'type="date"')) +
      field(
        'Điện cuối (kWh) – chỉ số cuối kỳ trước: ' + (dLast ? dLast.moi : 0),
        'tl-d',
        inp('tl-d', u.d ?? dLast?.moi ?? '', 'inputmode="numeric"'),
      ) +
      field(
        'Nước cuối (m³) – chỉ số cuối kỳ trước: ' + (nLast ? nLast.moi : 0),
        'tl-n',
        inp('tl-n', u.n ?? nLast?.moi ?? '', 'inputmode="numeric"'),
      ) +
      '</div></div>' +
      '<div class="grid g2" style="align-items:start"><div class="card"><h2>Khấu trừ chi phí hư hỏng</h2><div class="tablewrap"><table><thead><tr><th>Hạng mục</th><th class="right">Chi phí</th><th></th></tr></thead><tbody>' +
      (u.kt
        .map(
          (k, i) =>
            '<tr><td>' +
            esc(k.ten) +
            '</td><td class="right num">' +
            money(k.cp) +
            '</td><td><button class="link" data-act="tl-del" data-i="' +
            i +
            '">Xóa</button></td></tr>',
        )
        .join('') || '<tr><td colspan="3" class="muted">Chưa có khoản khấu trừ.</td></tr>') +
      '</tbody></table></div>' +
      '<div class="row" style="margin-top:10px">' +
      field('Hạng mục', 'tl-kten', inp('tl-kten', '')) +
      field('Chi phí', 'tl-kcp', inp('tl-kcp', '', 'inputmode="numeric" style="width:120px"')) +
      '<button class="btn out" data-act="tl-add">+ Thêm hạng mục</button></div></div>' +
      '<div class="card"><h2>Quyết toán tiền cọc</h2><div id="tl-q">' +
      quyetToanHtml(h) +
      '</div></div></div>' +
      '<div class="row"><button class="btn ok" data-act="tl-save">Lưu biên bản thanh lý</button><button class="btn out" data-act="tl-calc">Tính lại</button></div><div id="msg" class="errmsg" role="alert"></div>' +
      (S.bienban.length ? bbList() : '')
    );
  }
  function lastRead(pid, loai) {
    return S.chiso
      .filter((c) => c.phongId === pid && c.loai === loai)
      .sort((a, b) => b.thang.localeCompare(a.thang))[0];
  }
  function bbList() {
    return (
      '<div class="card"><h2>Biên bản đã lập</h2><div class="tablewrap"><table><thead><tr><th>Hợp đồng</th><th>Phòng</th><th>Ngày trả</th><th class="right">Khấu trừ</th><th class="right">Công nợ</th><th class="right">Cọc hoàn</th></tr></thead><tbody>' +
      S.bienban
        .slice()
        .reverse()
        .map(
          (b) =>
            '<tr><td>' +
            action('bb-print', hdLabel(H(b.hopDongId)) + ' · In', b.id) +
            '</td><td>' +
            esc(P(H(b.hopDongId).phongId).ten) +
            '</td><td>' +
            fmtD(b.ngayTra) +
            '</td><td class="right num">' +
            money(b.khauTru) +
            '</td><td class="right num">' +
            money(b.congNo) +
            '</td><td class="right num ' +
            (b.cocHoan < 0 ? 'c-bad' : '') +
            '">' +
            money(b.cocHoan) +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table></div></div>'
    );
  }

  function calcQT(h) {
    const m = (val('tl-ngay') || today()).slice(0, 7);
    const bills = S.hoadon.filter((i) => i.hopDongId === h.id);
    function cost(loai, input) {
      if (bills.some((i) => i.thang === m)) return 0;
      const r = lastRead(h.phongId, loai);
      const cu = r?.thang === m ? r.cu : r?.moi || 0;
      const moi = val(input) === '' ? r?.moi || 0 : toNum(val(input));
      return Math.max(0, moi - cu) * S.dv[loai];
    }
    const dien = cost('dien', 'tl-d'),
      nuoc = cost('nuoc', 'tl-n'),
      kt = ui.tl.kt.reduce((s, k) => s + k.cp, 0);
    const noHD = bills.reduce((s, i) => s + i.conNo, 0),
      congNo = noHD + dien + nuoc;
    return { dien, nuoc, kt, noHD, congNo, hoan: h.coc - kt - congNo };
  }
  function quyetToanHtml(h) {
    const q = calcQT(h);
    const r = (a, b, c = '') =>
      '<tr class="' + c + '"><td>' + a + '</td><td class="right num">' + b + '</td></tr>';
    return (
      '<div class="tablewrap"><table><tbody>' +
      r('Tiền cọc', money(h.coc)) +
      r('− Công nợ hóa đơn còn lại', money(q.noHD)) +
      r('− Điện nước kỳ cuối (chưa lập hóa đơn)', money(q.dien + q.nuoc)) +
      r('− Chi phí khấu trừ', money(q.kt)) +
      r('Tiền cọc hoàn trả', (q.hoan < 0 ? '−' : '') + money(Math.abs(q.hoan)), 'total') +
      '</tbody></table></div>' +
      (q.hoan < 0
        ? '<p class="errmsg">Khách còn nợ ' +
          money(-q.hoan) +
          ' đ. Hợp đồng sẽ chuyển sang “Kết thúc còn nợ”.</p>'
        : '')
    );
  }

  async function tlSave() {
    const h = H(Number(ui.tl.hd));
    if (!val('tl-d') || !val('tl-n')) throw Error('Cần nhập đủ điện và nước cuối kỳ.');
    const q = calcQT(h);
    if (
      !confirm(
        'Xác nhận thanh lý ' +
          hdLabel(h) +
          ' với số tiền ' +
          (q.hoan < 0 ? 'phải thu ' : 'hoàn ') +
          vnd(Math.abs(q.hoan)) +
          '?',
      )
    )
      return;
    await write('thanh-ly', {
      id: h.id,
      ngay: val('tl-ngay'),
      dien: toNum(val('tl-d')),
      nuoc: toNum(val('tl-n')),
      khauTru: ui.tl.kt,
      cocHoan: q.hoan,
    });
    ui.tl = { hd: '', kt: [] };
    render();
    printBB(S.bienban.find((b) => b.hopDongId === h.id).id);
  }
  function printBB(id) {
    const b = S.bienban.find((x) => x.id === id),
      h = H(b.hopDongId);
    const txt = [
      'BIÊN BẢN THANH LÝ HỢP ĐỒNG – SUNHOUSE',
      hdLabel(h) + ' · Phòng ' + P(h.phongId).ten,
      'Khách thuê ' + K(h.khachId).hoTen + ' · CCCD ' + K(h.khachId).cccd,
      'Ngày trả phòng ' + fmtD(b.ngayTra),
      '',
      'Tiền cọc ' + vnd(h.coc),
      'Công nợ khi bàn giao ' + vnd(b.congNo),
      'Khấu trừ ' + vnd(b.khauTru),
      b.lyDo || '',
      (b.cocHoan < 0 ? 'Khách còn phải nộp ' : 'Tiền cọc hoàn ') + vnd(Math.abs(b.cocHoan)),
      '',
      'Đại diện nhà trọ                    Khách thuê',
    ].join('\n');
    modal(
      '<h2>Biên bản thanh lý</h2><pre>' +
        esc(txt) +
        '</pre><div class="row">' +
        printBtn +
        closeBtn +
        '</div>',
    );
  }

  let reportCsv;
  async function showReport() {
    const tu = val('bc-tu'),
      den = val('bc-den');
    const report = await api('bao-cao?' + new URLSearchParams({ tu, den }));
    const labels = [
      'Tháng',
      'Tổng hóa đơn',
      'Thực thu',
      'Trừ cọc',
      'Còn nợ',
      'Điện (kWh)',
      'Nước (m³)',
      'Sửa chữa',
    ];
    const matrix = report.map((r) => [
      r.thang,
      r.tong,
      r.thucThu,
      r.truCoc,
      r.conNo,
      r.dien,
      r.nuoc,
      r.suaChua,
    ]);
    if (!matrix.some((r) => r.slice(1).some(Number))) return toast('Không có dữ liệu trong khoảng này.');
    const output = table(
      labels,
      matrix
        .map(
          (r) =>
            '<tr><td>' +
            esc(r[0]) +
            '</td>' +
            r
              .slice(1)
              .map((v) => '<td class="right">' + money(v) + '</td>')
              .join('') +
            '</tr>',
        )
        .join(''),
    );
    reportCsv = {
      name: 'Sunhouse_' + tu + '_' + den + '.csv',
      content: '\uFEFF' + [labels, ...matrix].map((r) => r.join(',')).join('\r\n'),
    };
    modal(
      '<h2>Báo cáo từ ' +
        esc(tu) +
        ' đến ' +
        esc(den) +
        '</h2>' +
        output +
        '<p class="hint">Thực thu tính theo ngày thu. Còn nợ là dư nợ hiện tại của hóa đơn trong kỳ.</p><div class="row">' +
        printBtn +
        action('csv', 'Tải CSV', '', 'btn') +
        closeBtn +
        '</div>',
    );
    $('.modal .box').style.width = 'min(1060px,100%)';
  }
  function reportView() {
    const m = ui.bc.m,
      c = m;
    const usage = (loai) =>
      S.chiso.filter((x) => x.loai === loai && x.thang === m).reduce((s, x) => s + x.moi - x.cu, 0);
    const hdM = S.hoadon.filter((i) => i.thang === m),
      tong = hdM.reduce((s, i) => s + i.tong, 0),
      thu = hdM.reduce((s, i) => s + Math.min(i.tong, daThu(i.id)), 0);
    const occ = S.phong.filter((p) => p.trangThai === 'DaThue').length,
      usable = S.phong.filter((p) => p.trangThai !== 'NgungSD').length;
    const months = [];
    for (let k = -5; k <= 0; k++) months.push(addM(c, k));
    const rev = months.map(invMonthRevenue),
      mx = Math.max(1, ...rev);
    const od = S.hoadon.filter(isOverdue);
    const sc = S.yeucau
      .filter((y) => y.trangThai === 'HoanThanh' && (y.ngayHoanThanh || '').slice(0, 7) === m)
      .reduce((s, y) => s + y.chiPhi, 0);
    const st = (a, b, cl) =>
      '<div class="card stat"><span>' + a + '</span><b class="' + cl + ' num">' + b + '</b></div>';
    return (
      '<div class="row">' +
      field('Tháng', 'bc-m', sel('bc-m', monthOpts(), m)) +
      printBtn +
      field('Từ tháng', 'bc-tu', inp('bc-tu', addM(m, -5), 'type="month"')) +
      field('Đến tháng', 'bc-den', inp('bc-den', m, 'type="month"')) +
      action('report-range', 'Tổng hợp theo kỳ', '', 'btn') +
      '</div><div class="card"><h2>Tiêu thụ và phòng trống</h2>Điện ' +
      money(usage('dien')) +
      ' kWh · Nước ' +
      money(usage('nuoc')) +
      ' m³ · Phòng trống hiện tại ' +
      (S.phong
        .filter((p) => p.trangThai === 'Trong')
        .map((p) => esc(p.ten))
        .join(', ') || '–') +
      '</div>' +
      '<div class="grid g4">' +
      st('Doanh thu đã thu trong tháng', money(invMonthRevenue(m)) + ' đ', 'c-acc') +
      st('Tổng hóa đơn đã lập', money(tong) + ' đ', '') +
      st('Đã thu / tổng hóa đơn', tong ? Math.round((thu / tong) * 100) + '%' : '–', 'c-ok') +
      st('Tỷ lệ lấp đầy', usable ? Math.round((occ / usable) * 100) + '%' : '–', 'c-warn') +
      '</div>' +
      '<div class="card"><h2>Doanh thu 6 tháng gần nhất (đồng)</h2><div class="bars">' +
      rev
        .map(
          (v) =>
            '<div><em class="num">' +
            (v ? money(v / 1000) + 'k' : '0') +
            '</em><i style="height:' +
            Math.max(1, Math.round((v / mx) * 120)) +
            'px"></i></div>',
        )
        .join('') +
      '</div><div class="barlab">' +
      months.map((x) => '<span>T' + Number(x.slice(5)) + '/' + x.slice(2, 4) + '</span>').join('') +
      '</div></div>' +
      '<div class="grid g2" style="align-items:start"><div class="card"><h2>Công nợ quá hạn</h2><div class="tablewrap"><table><thead><tr><th>Phòng</th><th>Hóa đơn</th><th>Hạn</th><th class="right">Còn nợ</th></tr></thead><tbody>' +
      (od
        .map(
          (i) =>
            '<tr><td>' +
            esc(P(H(i.hopDongId).phongId).ten) +
            '</td><td>' +
            i.id +
            '</td><td>' +
            fmtD(i.han) +
            '</td><td class="right num">' +
            money(conNo(i)) +
            '</td></tr>',
        )
        .join('') || '<tr><td colspan="4" class="muted">Không có công nợ quá hạn.</td></tr>') +
      '</tbody></table></div></div>' +
      '<div class="card"><h2>Chi phí sửa chữa trong tháng</h2><p class="stat"><b class="num">' +
      money(sc) +
      ' đ</b></p><p class="hint">Tổng chi phí các yêu cầu hoàn thành trong ' +
      fmtM(m).toLowerCase() +
      '.</p></div></div>'
    );
  }

  /* ---------- Cổng khách thuê (UC14–UC16) ---------- */
  function portalView() {
    const k = K(session.khachId);
    const hds = S.hopdong.filter(
      (h) => h.khachId === k.id && h.trangThai === 'HieuLuc' && h.ngayBD <= today(),
    );
    const allH = S.hopdong.filter((h) => h.khachId === k.id);
    const phong = hds[0] ? P(hds[0].phongId) : null;
    const inv = S.hoadon
      .filter((i) => allH.some((h) => h.id === i.hopDongId))
      .sort((a, b) => b.thang.localeCompare(a.thang)); // RB14
    const yc = S.yeucau.filter((y) => y.khachId === k.id).sort((a, b) => b.id - a.id);
    return (
      '<div class="portal"><header class="top"><h1>☀ Sunhouse – Cổng khách thuê</h1><div class="who">' +
      (phong ? 'Phòng ' + esc(phong.ten) + ' – ' : '') +
      esc(k.hoTen) +
      '<button data-act="theme">Giao diện</button><button data-act="logout">Đăng xuất</button></div></header><main class="content"><div class="grid g2" style="align-items:start">' +
      '<div class="card"><h2>Hóa đơn của tôi</h2><div class="tablewrap bills"><table><thead><tr><th>Tháng</th><th class="right">Tổng tiền</th><th>Hạn đóng</th><th>Trạng thái</th><th></th></tr></thead><tbody>' +
      (inv
        .map(
          (i) =>
            '<tr><td>' +
            i.thang.slice(5) +
            '/' +
            i.thang.slice(0, 4) +
            '</td><td class="right num">' +
            money(i.tong) +
            '</td><td>' +
            fmtD(i.han) +
            '</td><td>' +
            pill(...ttLabel[ttHD(i)]) +
            '</td><td><button class="link" data-act="inv-view" data-id="' +
            i.id +
            '">Xem</button></td></tr>',
        )
        .join('') || '<tr><td colspan="5" class="muted">Chưa có hóa đơn.</td></tr>') +
      '</tbody></table></div></div>' +
      '<div class="card"><h2>Gửi yêu cầu sửa chữa</h2>' +
      (phong
        ? field(
            'Phòng',
            'g-ph',
            sel(
              'g-ph',
              hds.map((h) => [h.id, P(h.phongId).ten]),
              hds[0].id,
            ),
          ) +
          '<div class="field" style="margin-top:8px"><label for="g-mt">Mô tả sự cố</label><textarea id="g-mt" placeholder="Ví dụ: Vòi nước bồn rửa bị rỉ"></textarea></div><div style="margin-top:8px">' +
          field(
            'Mức độ',
            'g-md',
            sel(
              'g-md',
              [
                ['Thường', 'Thường'],
                ['Khẩn', 'Khẩn'],
              ],
              'Thường',
            ),
          ) +
          '</div><div class="row" style="margin-top:12px"><button class="btn" data-act="gui-yc">Gửi yêu cầu</button></div><div id="msg" class="errmsg" role="alert"></div>'
        : '<p class="muted">Bạn chưa có hợp đồng đang hiệu lực nên chưa gửi được yêu cầu.</p>') +
      '</div></div>' +
      '<div class="card"><h2>Yêu cầu đã gửi</h2><div class="tablewrap"><table><thead><tr><th>Mã</th><th>Mô tả</th><th>Ngày gửi</th><th>Trạng thái</th></tr></thead><tbody>' +
      (yc
        .map(
          (y) =>
            '<tr><td>YC-' +
            y.id +
            '</td><td>' +
            esc(y.moTa) +
            '</td><td>' +
            fmtD(y.ngayGui.slice(0, 10)) +
            '</td><td>' +
            pill(...ycLabel[y.trangThai]) +
            '</td></tr>',
        )
        .join('') || '<tr><td colspan="4" class="muted">Bạn chưa gửi yêu cầu nào.</td></tr>') +
      '</tbody></table></div></div></main></div>'
    );
  }

  async function guiYC() {
    await write('yeu-cau', { hopDongId: Number(val('g-ph')), moTa: val('g-mt'), mucDo: val('g-md') });
    render();
    toast('Đã gửi yêu cầu sửa chữa');
  }
  function viewInv(id) {
    const i = S.hoadon.find((x) => x.id === id),
      h = H(i.hopDongId);
    if (h.khachId !== session.khachId) return; // RB14
    modal(
      '<h2>Hóa đơn ' +
        i.id +
        ' – ' +
        fmtM(i.thang) +
        '</h2><div class="tablewrap"><table><thead><tr><th>Khoản mục</th><th class="right">SL</th><th class="right">Đơn giá</th><th class="right">Thành tiền</th></tr></thead><tbody>' +
        i.lines
          .map(
            (l) =>
              '<tr><td>' +
              esc(l.ten) +
              '</td><td class="right num">' +
              l.sl +
              '</td><td class="right num">' +
              money(l.dg) +
              '</td><td class="right num">' +
              money(l.sl * l.dg) +
              '</td></tr>',
          )
          .join('') +
        '<tr class="total"><td colspan="3">Tổng cộng</td><td class="right num">' +
        money(i.tong) +
        '</td></tr></tbody></table></div><p>Đã thu ' +
        money(daThu(i.id)) +
        ' đ · trừ cọc ' +
        money(i.truCoc) +
        ' đ · còn nợ ' +
        money(conNo(i)) +
        ' đ · hạn đóng ' +
        fmtD(i.han) +
        '</p><div class="row"><button class="btn out" data-act="close">Đóng</button></div>',
    );
  }

  function depositView() {
    const rooms = S.phong.filter((p) => p.trangThai === 'Trong');
    const p = rooms.find((p) => p.id === ui.reserve) || rooms[0];
    const tt = { ConGiu: 'Đang giữ', HetHan: 'Hết hạn', DaDung: 'Đã dùng', Huy: 'Đã hủy' };
    return (
      '<div class="card"><h2>Giữ phòng trống</h2>' +
      (p && S.khach.length
        ? '<div class="row">' +
          field(
            'Phòng',
            'dc-p',
            sel(
              'dc-p',
              rooms.map((p) => [p.id, p.ten + ' · ' + vnd(L(p.loaiId).gia)]),
              p.id,
            ),
          ) +
          field('Khách đặt', 'dc-k', sel('dc-k', guestOptions())) +
          field('Ngày đặt', 'dc-d', inp('dc-d', today(), 'type="date"')) +
          field('Hạn giữ', 'dc-h', inp('dc-h', iso(new Date(Date.now() + 7 * 86400000)), 'type="date"')) +
          field('Tiền cọc', 'dc-t', inp('dc-t', money(L(p.loaiId).gia))) +
          action('deposit', 'Lưu phiếu', '', 'btn ok') +
          '</div>'
        : '<p>Cần có phòng trống và hồ sơ khách để giữ phòng.</p>') +
      '<p class="hint">Tạo hồ sơ mới trong mục Khách thuê. Phiếu hết hạn sẽ tự nhả phòng.</p></div>' +
      table(
        ['Phiếu', 'Phòng', 'Khách', 'Ngày đặt', 'Hạn giữ', 'Số tiền', 'Trạng thái', ''],
        S.phieucoc
          .map(
            (x) =>
              '<tr><td>PC-' +
              x.id +
              '</td><td>' +
              esc(P(x.phongId).ten) +
              '</td><td>' +
              esc(K(x.khachId).hoTen) +
              '</td><td>' +
              fmtD(x.ngayCoc) +
              '</td><td>' +
              fmtD(x.hetHan) +
              '</td><td>' +
              vnd(x.soTien) +
              '</td><td>' +
              tt[x.trangThai] +
              '</td><td>' +
              (x.trangThai === 'ConGiu'
                ? action('convert', 'Lập hợp đồng', x.phongId) +
                  ' ' +
                  action('cancel-deposit', 'Hủy phiếu', x.id, 'link bad')
                : '') +
              '</td></tr>',
          )
          .join(''),
      )
    );
  }
  function guestOptions() {
    return S.khach.map((k) => [k.id, k.hoTen + ' · ' + k.cccd]);
  }
  function serviceView() {
    return (
      '<div class="row">' +
      action('service-edit', '+ Thêm dịch vụ cố định', '', 'btn') +
      '</div>' +
      table(
        ['Dịch vụ', 'Đơn vị', 'Cách tính', 'Giá hiện tại', 'Giá mới nhất', 'Ngày áp dụng', ''],
        S.dichvu
          .map(
            (d) =>
              '<tr><td>' +
              esc(d.ten) +
              '</td><td>' +
              esc(d.donVi) +
              '</td><td>' +
              (d.cachTinh === 'TheoChiSo' ? 'Theo chỉ số' : 'Cố định') +
              '</td><td>' +
              vnd(d.hienTai) +
              '</td><td>' +
              vnd(d.gia) +
              '</td><td>' +
              fmtD(d.ngay) +
              '</td><td>' +
              action('service-edit', 'Đổi đơn giá', d.id) +
              '</td></tr>',
          )
          .join(''),
      ) +
      '<p class="hint">Đơn giá áp dụng theo ngày phát hành. Các hóa đơn đã lập giữ nguyên giá cũ.</p>'
    );
  }
  const roles = { ChuTro: 'Chủ trọ', QuanLy: 'Người quản lý', KhachThue: 'Khách thuê' };
  function accountView() {
    return (
      '<div class="row">' +
      action('account-edit', '+ Tạo tài khoản', '', 'btn') +
      '</div>' +
      table(
        ['Đăng nhập', 'Họ tên', 'Vai trò', 'Khách liên kết', 'Trạng thái', ''],
        S.users
          .map(
            (u) =>
              '<tr><td>' +
              esc(u.tk) +
              '</td><td>' +
              esc(u.ten) +
              '</td><td>' +
              roles[u.vaiTro] +
              '</td><td>' +
              esc(K(u.khachId)?.hoTen || '–') +
              '</td><td>' +
              (u.trangThai === 'Khoa' ? pill('Đã khóa', 'bad') : pill('Hoạt động', 'ok')) +
              '</td><td>' +
              action('account-edit', 'Chỉnh sửa', u.id) +
              '</td></tr>',
          )
          .join(''),
      )
    );
  }
  function editor(type, id) {
    let f = '',
      title = '';
    if (type === 'type') {
      const l = L(id) || {};
      title = 'Loại phòng';
      f =
        field('Tên loại', 'e-ten', inp('e-ten', l.ten)) +
        field('Diện tích (m²)', 'e-dt', inp('e-dt', l.dienTich, 'type="number" min="0.1" step="0.1"')) +
        field('Giá thuê', 'e-gia', inp('e-gia', money(l.gia))) +
        field('Mô tả', 'e-mt', inp('e-mt', l.moTa));
    }
    if (type === 'service') {
      const d = S.dichvu.find((d) => d.id === id) || {};
      title = 'Dịch vụ';
      f =
        field('Tên dịch vụ', 'e-ten', inp('e-ten', d.ten, id ? 'readonly' : '')) +
        field('Đơn vị', 'e-dv', inp('e-dv', d.donVi || 'phòng/tháng')) +
        field('Giá', 'e-gia', inp('e-gia', money(d.gia))) +
        field('Ngày áp dụng', 'e-ngay', inp('e-ngay', d.ngay > today() ? d.ngay : today(), 'type="date"'));
    }
    if (type === 'account') {
      const u = S.users.find((u) => u.id === id) || {};
      title = 'Tài khoản';
      f =
        field('Tên đăng nhập', 'e-tk', inp('e-tk', u.tk)) +
        field('Họ tên', 'e-ten', inp('e-ten', u.ten)) +
        field('Điện thoại', 'e-sdt', inp('e-sdt', u.sdt)) +
        field('Vai trò', 'e-vt', sel('e-vt', Object.entries(roles), u.vaiTro || 'QuanLy')) +
        field('Hồ sơ khách thuê', 'e-k', sel('e-k', [['', 'Chọn khách'], ...guestOptions()], u.khachId)) +
        field(
          'Trạng thái',
          'e-tt',
          sel(
            'e-tt',
            [
              ['HoatDong', 'Hoạt động'],
              ['Khoa', 'Khóa'],
            ],
            u.trangThai,
          ),
        ) +
        field(
          id ? 'Mật khẩu mới (bỏ trống để giữ nguyên)' : 'Mật khẩu (ít nhất 8 ký tự)',
          'e-mk',
          inp('e-mk', '', 'type="password" autocomplete="new-password"'),
        );
    }
    modal(
      '<h2>' +
        title +
        '</h2><div class="row">' +
        f +
        '</div><div class="row" style="margin-top:18px">' +
        action(type + '-save', 'Lưu', id, 'btn ok') +
        closeBtn +
        '</div>',
    );
    if (type === 'account') $('#e-k').disabled = val('e-vt') !== 'KhachThue';
  }
  async function saveEditor(type, id) {
    const common = { id: id || null, ten: val('e-ten') };
    if (type === 'type')
      await write('loai-phong', {
        ...common,
        dienTich: Number(val('e-dt')),
        gia: toNum(val('e-gia')),
        moTa: val('e-mt'),
      });
    if (type === 'service')
      await write('dich-vu', {
        ...common,
        donVi: val('e-dv'),
        gia: toNum(val('e-gia')),
        ngay: val('e-ngay'),
      });
    if (type === 'account') {
      const body = {
        ...common,
        tk: val('e-tk'),
        sdt: val('e-sdt'),
        vaiTro: val('e-vt'),
        khachId: val('e-vt') === 'KhachThue' ? Number(val('e-k')) : null,
        trangThai: val('e-tt'),
        mk: $('#e-mk').value || undefined,
      };
      if (id === session.id && body.mk) {
        await api('tai-khoan', body);
        location.reload();
        return;
      }
      await write('tai-khoan', body);
    }
    closeModal();
    render();
    toast('Đã lưu');
  }
  /* ---------- sự kiện ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const a = t.dataset.act,
      id = Number(t.dataset.id);
    guard(async () => {
      switch (a) {
        case 'nav':
          if (page !== t.dataset.p) await refresh();
          go(t.dataset.p);
          break;
        case 'reload':
          await refresh();
          render();
          toast('Đã làm mới');
          break;
        case 'logout':
          await api('logout', {});
          location.replace('/');
          break;
        case 'report-range':
          await showReport();
          break;
        case 'csv': {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([reportCsv.content], { type: 'text/csv;charset=utf-8' }));
          a.download = reportCsv.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          break;
        }
        case 'print':
          window.print();
          break;
        case 'type-edit':
        case 'service-edit':
        case 'account-edit':
          editor(a.split('-')[0], id);
          break;
        case 'type-save':
        case 'service-save':
        case 'account-save':
          await saveEditor(a.split('-')[0], id);
          break;
        case 'type-remove':
        case 'room-remove':
          if (confirm('Xác nhận xóa mục chưa sử dụng?')) {
            await write(a === 'room-remove' ? 'phong/xoa' : 'loai-phong/xoa', { id });
            ui.phong.edit = null;
            render();
          }
          break;
        case 'room-toggle': {
          const p = P(id);
          await write('phong', { ...p, trangThai: p.trangThai === 'NgungSD' ? 'Trong' : 'NgungSD' });
          ui.phong.edit = null;
          render();
          break;
        }
        case 'filter':
          Object.assign(ui.phong, { min: toNum(val('fmin')), max: toNum(val('fmax')), tang: val('ftang') });
          render();
          break;
        case 'reserve':
          ui.reserve = id;
          go('dat-coc');
          break;
        case 'deposit':
          await write('dat-coc', {
            phongId: Number(val('dc-p')),
            khachId: Number(val('dc-k')),
            ngayCoc: val('dc-d'),
            hetHan: val('dc-h'),
            soTien: toNum(val('dc-t')),
          });
          render();
          toast('Đã giữ phòng');
          break;
        case 'convert':
          ui.hd = { tab: 'lap', pre: { phongId: id }, nguoiO: [] };
          go('hop-dong');
          break;
        case 'cancel-deposit':
          if (confirm('Hủy phiếu cọc này?')) {
            await write('dat-coc/huy', { id });
            render();
          }
          break;
        case 'residence':
          showResidence(H(id));
          break;
        case 'declare':
          await write('luu-tru', { id });
          closeModal();
          render();
          toast('Đã ghi ngày khai báo');
          break;
        case 'receipt':
          receipt(id);
          break;
        case 'bb-print':
          printBB(id);
          break;
        case 'debt-filter':
          ui.hoadon.debtMonth = !ui.hoadon.debtMonth;
          debtModal();
          break;
        case 'issue': {
          const result = await write('hoa-don', { thang: preview.thang, maXacNhan: preview.maXacNhan });
          closeModal();
          render();
          toast('Đã lập ' + result.soLuong + ' hóa đơn');
          break;
        }
        case 'menu':
          document.body.classList.toggle('navopen');
          break;
        case 'theme': {
          const r = document.documentElement,
            cur = r.getAttribute('data-theme');
          r.setAttribute(
            'data-theme',
            cur === 'dark'
              ? 'light'
              : cur === 'light'
                ? 'dark'
                : matchMedia('(prefers-color-scheme:dark)').matches
                  ? 'light'
                  : 'dark',
          );
          break;
        }
        case 'close':
          closeModal();
          break;
        case 'copy': {
          const el = document.getElementById(t.dataset.src);
          try {
            navigator.clipboard.writeText(el.textContent).then(
              () => toast('Đã sao chép'),
              () => toast('Không sao chép được, hãy bôi đen và copy tay', true),
            );
          } catch (x) {
            toast('Không sao chép được, hãy bôi đen và copy tay', true);
          }
          break;
        }
        case 'roomgo': {
          const p = P(id);
          ui.phong = { q: p.ten, tt: '', loai: '', edit: null };
          go('phong');
          break;
        }
        // phòng
        case 'room-new':
          ui.phong.edit = { id: null };
          render();
          break;
        case 'room-edit':
          ui.phong.edit = Object.assign({}, P(id));
          render();
          break;
        case 'room-cancel':
          ui.phong.edit = null;
          render();
          break;
        case 'room-save':
          await roomSave();
          break;
        // khách
        case 'guest-new':
          ui.khach.edit = { id: null };
          render();
          break;
        case 'guest-edit':
          ui.khach.edit = Object.assign({}, K(id));
          render();
          break;
        case 'guest-cancel':
          ui.khach.edit = null;
          render();
          break;
        case 'guest-save':
          await guestSave();
          break;
        // hợp đồng
        case 'hd-tab':
          ui.hd.tab = t.dataset.t;
          render();
          contractInit();
          break;
        case 'hd-addo': {
          const ten = val('n-ten'),
            cccd = val('n-cccd');
          const er = validGuest(ten, cccd, null);
          if (er && !/đã tồn tại/.test(er)) {
            $('#msg').textContent = er;
            break;
          }
          if (ui.hd.nguoiO.some((n) => n.cccd === cccd)) {
            $('#msg').textContent = 'CCCD đã có trong danh sách người ở.';
            break;
          }
          ui.hd.nguoiO.push({ hoTen: ten, cccd, ngayVao: val('h-bd') || today(), queQuan: val('n-que') });
          $('#n-ten').value = '';
          $('#n-cccd').value = '';
          $('#n-que').value = '';
          $('#msg').textContent = '';
          paintNguoiO();
          break;
        }
        case 'hd-delo':
          ui.hd.nguoiO.splice(Number(t.dataset.i), 1);
          paintNguoiO();
          break;
        case 'hd-save':
          await hdSave(t.dataset.print === '1');
          break;
        case 'hd-reset':
          ui.hd = { tab: 'lap', pre: null, nguoiO: [] };
          render();
          contractInit();
          break;
        // điện nước
        case 'dn-reload':
          await refresh();
          render();
          meterCalc();
          break;
        case 'dn-save':
          await meterSave();
          break;
        // hóa đơn
        case 'inv-make':
          await invMake();
          break;
        case 'inv-sel':
          ui.hoadon.sel = t.dataset.id;
          render();
          break;
        case 'pay':
          await pay();
          break;
        case 'debt':
          debtModal();
          break;
        case 'inv-view':
          viewInv(t.dataset.id);
          break;
        // sửa chữa
        case 'sc-sel':
          ui.sc.sel = id;
          render();
          break;
        case 'sc-upd':
          await scApply('upd');
          break;
        case 'sc-send':
          await scApply('send');
          break;
        case 'sc-done':
          await scApply('done');
          break;
        case 'sc-ok':
          await scApply('ok');
          break;
        case 'sc-no':
          await scApply('no');
          break;
        case 'gui-yc':
          await guiYC();
          break;
        // thanh lý
        case 'tl-add': {
          const ten = val('tl-kten'),
            cp = toNum(val('tl-kcp'));
          if (!ten || cp <= 0) {
            $('#msg').textContent = 'Nhập tên hạng mục và chi phí lớn hơn 0.';
            break;
          }
          ui.tl.ngay = val('tl-ngay');
          ui.tl.d = val('tl-d');
          ui.tl.n = val('tl-n');
          ui.tl.kt.push({ ten, cp });
          render();
          break;
        }
        case 'tl-del':
          ui.tl.ngay = val('tl-ngay');
          ui.tl.d = val('tl-d');
          ui.tl.n = val('tl-n');
          ui.tl.kt.splice(Number(t.dataset.i), 1);
          render();
          break;
        case 'tl-calc': {
          const h = hdActive().find((x) => String(x.id) === ui.tl.hd);
          if (h) $('#tl-q').innerHTML = quyetToanHtml(h);
          break;
        }
        case 'tl-save':
          await tlSave();
          break;
      }
    });
  });
  document.addEventListener('submit', (e) => {
    if (e.target.dataset.form === 'login') {
      e.preventDefault();
      guard(doLogin);
    }
  });
  document.addEventListener('change', (e) => {
    const id = e.target.id;

    if (id === 'e-vt') $('#e-k').disabled = val('e-vt') !== 'KhachThue';
    if (id === 'dc-p') $('#dc-t').value = money(L(P(Number(val('dc-p'))).loaiId).gia);
    if (id === 'inv-room') {
      ui.hoadon.room = val('inv-room');
      render();
    }
    if (id === 'inv-tt') {
      ui.hoadon.tt = val('inv-tt');
      render();
    }
    if (id === 'ftt') {
      ui.phong.tt = e.target.value;
      render();
    } else if (id === 'fl') {
      ui.phong.loai = e.target.value;
      render();
    } else if (id === 'h-phong') phongChanged();
    else if (id === 'dn-m') {
      ui.dn.m = e.target.value;
      render();
      meterCalc();
    } else if (id === 'hd-m') {
      ui.hoadon.m = e.target.value;
      ui.hoadon.sel = null;
      render();
    } else if (id === 'sc-f') {
      ui.sc.f = e.target.value;
      ui.sc.sel = null;
      render();
    } else if (id === 'bc-m') {
      ui.bc.m = e.target.value;
      render();
    } else if (id === 'tl-hd') {
      ui.tl = { hd: e.target.value, kt: [] };
      render();
    }
  });
  document.addEventListener('input', (e) => {
    const id = e.target.id,
      c = e.target.classList;
    if (id === 'fq') {
      ui.phong.q = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const n = $('#fq');
      n.focus();
      n.setSelectionRange(pos, pos);
    } else if (id === 'kq') {
      ui.khach.q = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const n = $('#kq');
      n.focus();
      n.setSelectionRange(pos, pos);
    } else if (id === 'h-find') khachFind();
    else if (c.contains('dmoi') || c.contains('nmoi') || c.contains('dcu') || c.contains('ncu')) meterCalc();
    else if (id === 'h-gia') $('#h-coc').value = val('h-gia');
    else if (id === 'tl-d' || id === 'tl-n' || id === 'tl-ngay') {
      const h = hdActive().find((x) => String(x.id) === ui.tl.hd);
      if (h) $('#tl-q').innerHTML = quyetToanHtml(h);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
  window.addEventListener('hashchange', () => {
    const p = location.hash.slice(1);
    if (session && session.vaiTro !== 'KhachThue' && TITLE[p] && p !== page) {
      page = p;
      render();
      afterRender();
    }
  });

  function afterRender() {
    contractInit();
    if (page === 'dien-nuoc') meterCalc();
  }
  const _render = render;
  render = function () {
    _render();
    afterRender();
  };
  if (location.hash && TITLE[location.hash.slice(1)]) page = location.hash.slice(1);

  (async () => {
    try {
      await refresh();
    } catch (e) {
      if (!e.message.includes('đăng nhập')) toast(e.message, true);
    }
    render();
  })();
})();
