// ════════════════════════════════════════════════════════════════════
// DASBOR 3D v2 — UI 3D futuristik untuk 5672231.html (Admin Dashboard)
//  • Tiap menu = "slide" panel kaca; pindah menu berputar 3D (maju/mundur).
//  • HP: geser kiri/kanan untuk pindah slide (panel ikut jari), gyro memiringkan
//    kartu, HUD & latar (paralaks). Desktop: kursor menggantikan gyro, panah ← →.
//  • v4: SATU navigasi saja — "roda menu" carousel 3D di bawah layar (geser/ketuk/
//    roda mouse). Sidebar, dok & ikhtisar lama disembunyikan saat efek hidup.
//  • Latar cerah menenangkan (CSS murni): mentari, awan, burung, angin, daun terbang,
//    ombak sawah, serbuk; kerbau & petani membajak di pematang di belakang roda.
// Logika data tidak disentuh: switchTab asli hanya dibungkus. Semua efek bisa
// dimatikan lewat tombol "Efek 3D" (tersimpan per perangkat).
// ════════════════════════════════════════════════════════════════════

const KUNCI_EFEK = 'ds-efek-3d';
const KUNCI_GYRO = 'ds-gyro';

const gerakDikurangi = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sentuh = matchMedia('(pointer: coarse)').matches;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const perluIzinGyro = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

const URUTAN_TAB = ['dashboard', 'inbox', 'reminders', 'audit', 'calendar', 'data', 'analysis'];
const LABEL = { dashboard: 'Beranda', inbox: 'Inbox', reminders: 'Pengingat', audit: 'Riwayat', calendar: 'Kalender', data: 'Data', analysis: 'Analisis' };
const KET = {
  dashboard: 'Ringkasan hari ini',
  inbox: 'Permintaan reservasi masuk',
  reminders: 'WhatsApp yang perlu dikirim',
  audit: 'Siapa mengubah apa',
  calendar: 'Jadwal per tanggal',
  data: 'Menu & lokasi',
  analysis: 'Grafik & laporan',
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const batas = (v, a, b) => Math.max(a, Math.min(b, v));
const navDari = (tab) => $(`.nav-item[data-tab="${tab}"]`);
const ikonDari = (tab) => (navDari(tab)?.querySelector('i')?.className) || 'fas fa-leaf';
const judulDari = (tab) => (navDari(tab)?.textContent.trim().replace(/\s*\d+$/, '')) || LABEL[tab];

let efekHidup = localStorage.getItem(KUNCI_EFEK) !== '0';
let tabAktif = ($('.nav-item.active') || {}).dataset?.tab || 'dashboard';

const SALAM = (j) => (j >= 4 && j < 10 ? 'Selamat pagi' : j >= 4 && j < 15 ? 'Selamat siang' : j >= 4 && j < 18 ? 'Selamat sore' : 'Selamat malam');

const main = $('#main-content');
const loginOverlay = $('#login-overlay');
const root = document.documentElement;

// ════════════════════════════════════════════════════════════════════
// 1. LATAR RUANG (dipasang di body dan di layar login)
// ════════════════════════════════════════════════════════════════════
function buatRuang(id) {
  const r = document.createElement('div');
  r.className = 'd3-ruang';
  if (id) r.id = id;
  r.setAttribute('aria-hidden', 'true');
  const butir = Array.from({ length: 12 }, (_, i) =>
    `<i style="--x:${(i * 37 + 11) % 100}%;--d:${16 + (i * 7) % 14}s;--t:-${(i * 5.3) % 20}s;--s:${4 + (i * 3) % 6}px"></i>`).join('');
  const WARNA_DAUN = ['#8fd36f', '#6cbf5a', '#b9dd6a', '#f2c36b', '#7cc98a', '#e8a95c', '#9ad77c'];
  const daun = WARNA_DAUN.map((w, i) =>
    `<i style="--y:${10 + (i * 23) % 62}vh;--d:${17 + (i * 5) % 12}s;--t:-${(i * 4.1).toFixed(1)}s;--w:${w};--u:${9 + (i * 3) % 7}px"><b></b></i>`).join('');
  const kunang = Array.from({ length: 10 }, (_, i) =>
    `<i style="--x:${(i * 41 + 7) % 96}%;--y:${8 + (i * 29) % 70}%;--d:${5 + (i * 3) % 6}s;--t:-${(i * 1.7).toFixed(1)}s"></i>`).join('');
  const burung = '<svg viewBox="0 0 120 50"><g class="d3-sayap"><path d="M0 14 Q7 6 14 14 Q21 6 28 14"/></g>'
    + '<g class="d3-sayap s2" transform="translate(40 20)"><path d="M0 10 Q6 3 12 10 Q18 3 24 10"/></g>'
    + '<g class="d3-sayap s3" transform="translate(78 4)"><path d="M0 9 Q5 3 10 9 Q15 3 20 9"/></g></svg>';
  const hembus = '<svg viewBox="0 0 320 40" preserveAspectRatio="none"><path d="M0 24 C60 6 110 36 170 20 S270 8 320 22"/></svg>';
  r.innerHTML = `
    <div class="d3-mentari"></div>
    <div class="d3-cahaya d3-c1"></div><div class="d3-cahaya d3-c2"></div><div class="d3-cahaya d3-c3"></div>
    <div class="d3-awan d3-a1"></div><div class="d3-awan d3-a2"></div><div class="d3-awan d3-a3"></div>
    <div class="d3-burung d3-b1">${burung}</div><div class="d3-burung d3-b2">${burung}</div>
    <div class="d3-angin"><div class="d3-hembus d3-h1">${hembus}</div><div class="d3-hembus d3-h2">${hembus}</div><div class="d3-hembus d3-h3">${hembus}</div></div>
    <div class="d3-butir">${butir}</div>
    <div class="d3-sawah"><div class="d3-ombak d3-o1"></div><div class="d3-ombak d3-o2"></div><div class="d3-ombak d3-o3"></div></div>
    <div class="d3-daun">${daun}</div>
    <div class="d3-kabut"><i></i><i></i></div>
    <div class="d3-bintang"><i></i><i></i></div>
    <div class="d3-kunang">${kunang}</div>`;
  return r;
}
document.body.insertBefore(buatRuang('d3-ruang'), document.body.firstChild);
loginOverlay.insertBefore(buatRuang('d3-ruang-login'), loginOverlay.firstChild);

// ════════════════════════════════════════════════════════════════════
// 2. HUD (kepala) di atas setiap slide
// ════════════════════════════════════════════════════════════════════
const hud = document.createElement('header');
hud.id = 'd3-hud';
hud.innerHTML = `
  <div class="d3-hud-kiri">
    <div class="d3-salam"></div>
    <div class="d3-judul"><span class="d3-judul-ikon"><i></i></span><span class="d3-judul-teks"></span></div>
    <div class="d3-chip-baris">
      <span class="d3-chip" data-chip="jam"><i class="far fa-clock"></i><b></b></span>
      <span class="d3-chip" data-chip="tamu"><i class="fas fa-users"></i><b></b></span>
      <button type="button" class="d3-chip d3-chip-tombol" data-chip="pending"><i class="fas fa-inbox"></i><b></b></button>
    </div>
  </div>
  <div class="d3-hud-kanan">
    <div class="d3-slide-nav">
      <button type="button" class="d3-panah" data-arah="-1" aria-label="Menu sebelumnya"><i class="fas fa-chevron-left"></i></button>
      <div class="d3-penghitung"><b class="d3-no">01</b><span>/ ${String(URUTAN_TAB.length).padStart(2, '0')}</span></div>
      <button type="button" class="d3-panah" data-arah="1" aria-label="Menu berikutnya"><i class="fas fa-chevron-right"></i></button>
    </div>
    <div class="d3-hud-alat">
      <button type="button" class="d3-alat" data-alat="gyro" title="Gyro: miringkan HP untuk efek 3D"><i class="fas fa-mobile-screen"></i><span>Gyro</span></button>
      <button type="button" class="d3-alat" data-alat="efek" title="Matikan efek 3D (kembali ke tampilan biasa dengan menu samping)"><i class="fas fa-cube"></i><span>3D</span></button>
      <button type="button" class="d3-alat d3-alat-keluar" data-alat="keluar" title="Logout"><i class="fas fa-sign-out-alt"></i><span>Keluar</span></button>
    </div>
  </div>
  <div class="d3-pindai"></div>`;
main.insertBefore(hud, main.firstChild);
if (!sentuh) $('[data-alat="gyro"]', hud).hidden = true;

$$('.d3-panah', hud).forEach((b) => b.addEventListener('click', () => geser(+b.dataset.arah)));
$('[data-chip="pending"]', hud).addEventListener('click', () => keTab('inbox'));
$('[data-alat="efek"]', hud).addEventListener('click', () => terapkanEfek(false, true));
$('[data-alat="keluar"]', hud).addEventListener('click', () => window.handleLogout && window.handleLogout());
$('[data-alat="gyro"]', hud).addEventListener('click', () => aturGyro(!gyroHidup, true));

// ════════════════════════════════════════════════════════════════════
// 3. SAKLAR "Efek 3D" di sidebar (hanya terlihat saat efek mati → untuk menyalakan lagi)
// ════════════════════════════════════════════════════════════════════
const saklar = document.createElement('button');
saklar.type = 'button';
saklar.className = 'd3-saklar';
saklar.setAttribute('role', 'switch');
saklar.innerHTML = '<span><i class="fas fa-cube"></i>&nbsp; Efek 3D</span><span class="d3-tuas"></span>';
$('.sidebar-footer').insertBefore(saklar, $('.sidebar-footer').firstChild);
saklar.addEventListener('click', () => terapkanEfek(!efekHidup, true));

// ════════════════════════════════════════════════════════════════════
// 4. RODA MENU — satu-satunya navigasi: carousel 3D di bawah layar,
//    berdiri di atas pematang sawah (kerbau & petani membajak di belakangnya).
//    Ketuk kartu = buka. Geser kiri/kanan = putar roda, lepas = buka kartu depan.
// ════════════════════════════════════════════════════════════════════
// Kerbau & petani membajak: sprite 4 frame (ilustrasi Gemini, latar dibuang), menghadap kanan.
const KERBAU = `<div class="d3-bajak-sprite"><img src="assets/dasbor3d/kerbau-jalan.png?v=1" alt="" draggable="false" decoding="async"></div>`;

const roda = document.createElement('nav');
roda.id = 'd3-roda';
roda.setAttribute('aria-label', 'Menu utama');
roda.innerHTML = `
  <div class="d3-pematang" aria-hidden="true">
    <div class="d3-pm-tanah"></div>
    <div class="d3-bajak"><div class="d3-bajak-balik">${KERBAU}</div></div>
    <div class="d3-pm-depan"></div>
    <div class="d3-padi"></div>
  </div>
  <div class="d3-roda-panggung">
    <div class="d3-roda-alas" aria-hidden="true"></div>
    ${URUTAN_TAB.map((t) => `
    <button type="button" class="d3-rk" data-ke="${t}" title="${judulDari(t)} — ${KET[t]}">
      <span class="d3-rk-ikon"><i class="${ikonDari(t)}"></i></span>
      <span class="d3-rk-nama">${LABEL[t]}</span>
      <span class="d3-rk-badge"></span>
    </button>`).join('')}
  </div>`;
document.body.appendChild(roda);
const panggung = $('.d3-roda-panggung', roda);
const kartuRoda = $$('.d3-rk', roda);
const N = URUTAN_TAB.length;
const idxTab = (t) => Math.max(0, URUTAN_TAB.indexOf(t));

let posRoda = idxTab(tabAktif), posTarget = posRoda, rafRoda = 0;
// Getar halus seperti memutar kenop (HP Android; iPhone/Safari mengabaikan dengan aman)
let kenopTerakhir = Math.round(posRoda);
const getar = (ms) => { try { if (sentuh && efekHidup && navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
const spasiRoda = () => batas((roda.clientWidth || 360) / 7.6, 80, 158);
function tataRoda() {
  const s = spasiRoda();
  kartuRoda.forEach((k, i) => {
    const o = i - posRoda, a = Math.abs(o), dekat = Math.max(0, 1 - a);
    const x = o * s * (1 - Math.min(a, 3) * 0.045);
    k.style.transform = `translate3d(${x.toFixed(1)}px,${(-dekat * 12).toFixed(1)}px,${(-a * 46).toFixed(1)}px) rotateY(${batas(-o * 26, -66, 66).toFixed(2)}deg) scale(${(1 + dekat * 0.16).toFixed(3)})`;
    k.style.opacity = a > 6.5 ? '0' : (1 - Math.min(a, 4) * 0.11).toFixed(3);
    k.style.zIndex = String(60 - Math.round(a * 10));
    k.style.setProperty('--dekat', dekat.toFixed(3));
    k.classList.toggle('depan', a < 0.5);
    k.tabIndex = 0;
  });
}
let waktuRoda = 0;
function animRoda(t) {
  rafRoda = 0;
  const dt = waktuRoda ? Math.min(t - waktuRoda, 400) : 16;
  waktuRoda = t;
  const d = posTarget - posRoda;
  posRoda = Math.abs(d) < 0.002 ? posTarget : posRoda + d * (1 - Math.exp(-dt / 95));   // berbasis waktu
  if (posRoda === posTarget) waktuRoda = 0;
  tataRoda();
  if (posRoda !== posTarget) rafRoda = requestAnimationFrame(animRoda);
}
function arahkanRoda(p, langsung) {
  posTarget = p;
  if (langsung || gerakDikurangi || !efekHidup) { posRoda = p; tataRoda(); return; }
  if (!rafRoda) rafRoda = requestAnimationFrame(animRoda);
}
addEventListener('resize', () => tataRoda());

// Tarik / ketuk
let tarik = null;
panggung.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  tarik = { id: e.pointerId, x: e.clientX, p: posRoda, geser: false, kartu: e.target.closest('.d3-rk'), jejak: [[performance.now(), e.clientX]] };
});
panggung.addEventListener('pointermove', (e) => {
  if (!tarik || e.pointerId !== tarik.id) return;
  const dx = e.clientX - tarik.x;
  if (!tarik.geser) {
    if (Math.abs(dx) < 8) return;
    tarik.geser = true;
    try { panggung.setPointerCapture(e.pointerId); } catch (_) {}
    roda.classList.add('ditarik');
    cancelAnimationFrame(rafRoda); rafRoda = 0; waktuRoda = 0;
  }
  posRoda = posTarget = batas(tarik.p - dx / spasiRoda(), -0.45, N - 0.55);
  tataRoda();
  const kenop = Math.round(batas(posRoda, 0, N - 1));
  if (kenop !== kenopTerakhir) { kenopTerakhir = kenop; getar(6); }
  tarik.jejak.push([performance.now(), e.clientX]);
  if (tarik.jejak.length > 6) tarik.jejak.shift();
});
function lepasRoda(e, batal) {
  if (!tarik || (e && e.pointerId !== tarik.id)) return;
  const t = tarik; tarik = null;
  roda.classList.remove('ditarik');
  if (batal) { arahkanRoda(idxTab(tabAktif)); return; }
  if (!t.geser) { if (t.kartu) pilihKartu(t.kartu.dataset.ke); return; }
  const [t0, x0] = t.jejak[0], [t1, x1] = t.jejak[t.jejak.length - 1];
  const laju = (x1 - x0) / Math.max(16, t1 - t0);              // px/ms
  const i = Math.round(batas(posRoda - (laju * 140) / spasiRoda(), 0, N - 1));
  if (URUTAN_TAB[i] !== tabAktif) keTab(URUTAN_TAB[i]); else arahkanRoda(i);
}
panggung.addEventListener('pointerup', (e) => lepasRoda(e, false));
panggung.addEventListener('pointercancel', (e) => lepasRoda(e, true));
kartuRoda.forEach((k) => k.addEventListener('click', (e) => { if (e.detail === 0) pilihKartu(k.dataset.ke); }));   // papan ketik
function pilihKartu(tab) {
  if (tab === tabAktif) { window.scrollTo({ top: 0, behavior: gerakDikurangi ? 'auto' : 'smooth' }); arahkanRoda(idxTab(tab)); }
  else keTab(tab);
}
// Roda mouse / touchpad di atas roda → pindah satu menu per gerakan
let akumRoda = 0, jedaRoda = 0;
roda.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (performance.now() < jedaRoda) return;
  akumRoda += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(akumRoda) > 40) { geser(akumRoda > 0 ? 1 : -1); akumRoda = 0; jedaRoda = performance.now() + 260; }
}, { passive: false });

// Lencana jumlah → roda
const PETA_BADGE = { inbox: '#sidebar-badge', reminders: '#reminder-badge' };
function nilaiBadge(tab) {
  const asli = $(PETA_BADGE[tab] || '#tidak-ada');
  if (!asli) return '';
  const t = asli.textContent.trim();
  return getComputedStyle(asli).display !== 'none' && t !== '0' ? t : '';
}
function salinBadge() {
  for (const tab of Object.keys(PETA_BADGE)) {
    const kopi = $(`.d3-rk[data-ke="${tab}"] .d3-rk-badge`, roda);
    const v = nilaiBadge(tab);
    kopi.textContent = v;
    kopi.style.display = v ? 'flex' : 'none';
  }
}
Object.values(PETA_BADGE).forEach((sel) => {
  const el = $(sel);
  if (el) new MutationObserver(salinBadge).observe(el, { attributes: true, childList: true, characterData: true, subtree: true });
});
salinBadge();

// Petunjuk tepi saat menggeser (menampilkan menu tujuan)
const intip = document.createElement('div');
intip.id = 'd3-intip';
intip.innerHTML = '<span class="d3-intip-ikon"><i></i></span><span class="d3-intip-teks"></span>';
document.body.appendChild(intip);

// ════════════════════════════════════════════════════════════════════
// 5. PERPINDAHAN SLIDE 3D (bungkus switchTab asli)
// ════════════════════════════════════════════════════════════════════
function segarkanJudul(animasi) {
  const judul = $('.d3-judul', hud);
  $('.d3-judul-ikon i', judul).className = ikonDari(tabAktif);
  $('.d3-judul-teks', judul).textContent = judulDari(tabAktif);
  const i = URUTAN_TAB.indexOf(tabAktif);
  $('.d3-no', hud).textContent = String(i + 1).padStart(2, '0');
  $('.d3-panah[data-arah="-1"]', hud).disabled = i <= 0;
  $('.d3-panah[data-arah="1"]', hud).disabled = i >= URUTAN_TAB.length - 1;
  if (animasi && efekHidup && !gerakDikurangi) { judul.classList.remove('ganti'); void judul.offsetWidth; judul.classList.add('ganti'); }
  kartuRoda.forEach((k) => { k.classList.toggle('aktif', k.dataset.ke === tabAktif); k.setAttribute('aria-current', k.dataset.ke === tabAktif ? 'page' : 'false'); });
  arahkanRoda(i);
}

function bersihkanTransisi(el) {
  el.classList.remove('d3-keluar', 'd3-masuk', 'd3-seret', 'd3-pulih');
  ['--arah', '--awal', 'top', 'left', 'width', 'transform', 'opacity'].forEach((p) => el.style.removeProperty(p));
}

const switchTabAsli = window.switchTab;
window.switchTab = function (tabId, el) {
  const iLama = URUTAN_TAB.indexOf(tabAktif), iBaru = URUTAN_TAB.indexOf(tabId);
  const arah = iBaru >= iLama ? 1 : -1;
  const lama = $('.section.active', main);
  const animasi = efekHidup && !gerakDikurangi && lama && tabId !== tabAktif && main.offsetParent !== null;

  if (animasi) {
    // Bekukan slide lama di posisinya agar bisa berputar keluar.
    $$('.section.d3-keluar', main).forEach(bersihkanTransisi);
    const r = lama.getBoundingClientRect(), m = main.getBoundingClientRect();
    const posisiSeret = lama.style.transform;
    bersihkanTransisi(lama);
    lama.style.top = (r.top - m.top) + 'px';
    lama.style.left = (r.left - m.left) + 'px';
    lama.style.width = r.width + 'px';
    lama.style.setProperty('--arah', arah);
    if (posisiSeret) lama.style.setProperty('--awal', posisiSeret);
    lama.classList.add('d3-keluar');
    main.classList.add('d3-beralih');
    clearTimeout(lama._d3t);
    lama._d3t = setTimeout(() => { bersihkanTransisi(lama); main.classList.remove('d3-beralih'); }, 680);
  }

  const hasil = switchTabAsli.apply(this, arguments);
  tabAktif = tabId;
  const baru = $('#tab-' + tabId);
  if (animasi && baru) {
    bersihkanTransisi(baru);
    baru.style.setProperty('--arah', arah);
    void baru.offsetWidth;
    baru.classList.add('d3-masuk');
    clearTimeout(baru._d3t);
    baru._d3t = setTimeout(() => baru.classList.remove('d3-masuk'), 800);
  }
  segarkanJudul(true);
  kenopTerakhir = URUTAN_TAB.indexOf(tabId);
  getar(12);
  dasar = null;                                   // pusatkan ulang gyro di slide baru
  return hasil;
};

function keTab(tab) {
  if (!URUTAN_TAB.includes(tab)) return;
  window.switchTab(tab, navDari(tab));
}
function geser(d) {
  const i = URUTAN_TAB.indexOf(tabAktif) + d;
  if (i >= 0 && i < URUTAN_TAB.length) keTab(URUTAN_TAB[i]);
}

// Papan ketik: ← → pindah slide (bukan saat mengetik / ada modal terbuka)
function adaModal() {
  return [...document.body.children].some((d) => {
    if (d.id.startsWith('d3-') || d === loginOverlay) return false;
    const s = getComputedStyle(d);
    return s.position === 'fixed' && s.display !== 'none' && s.visibility !== 'hidden' && +s.zIndex >= 3000;
  });
}
addEventListener('keydown', (e) => {
  if (!efekHidup || e.altKey || e.ctrlKey || e.metaKey) return;
  if (main.offsetParent === null) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  if (adaModal()) return;
  if (e.key === 'ArrowRight') { geser(1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { geser(-1); e.preventDefault(); }
});

// ════════════════════════════════════════════════════════════════════
// 6. GESER DENGAN JARI (slide ikut jari, lepas → pindah / kembali)
// ════════════════════════════════════════════════════════════════════
function bisaGulirMendatar(el) {
  for (let n = el; n && n !== main; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}
let seret = null;
main.addEventListener('touchstart', (e) => {
  seret = null;
  if (!efekHidup || gerakDikurangi || e.touches.length !== 1) return;
  const t = e.target;
  if (t.closest('input, textarea, select, [contenteditable], #d3-hud') || bisaGulirMendatar(t)) return;
  const p = e.touches[0];
  seret = { x: p.clientX, y: p.clientY, t: performance.now(), kunci: null, dx: 0, sec: $('.section.active', main) };
}, { passive: true });

main.addEventListener('touchmove', (e) => {
  if (!seret || !seret.sec) return;
  const p = e.touches[0];
  const dx = p.clientX - seret.x, dy = p.clientY - seret.y;
  if (!seret.kunci) {
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
    seret.kunci = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
    if (seret.kunci === 'y') return;
    seret.sec.classList.add('d3-seret');
  }
  if (seret.kunci !== 'x') return;
  const i = URUTAN_TAB.indexOf(tabAktif);
  const tujuan = URUTAN_TAB[i + (dx < 0 ? 1 : -1)];
  const efektif = tujuan ? dx : dx * 0.25;              // ujung daftar: terasa "karet"
  seret.dx = dx;
  const w = main.clientWidth || 360;
  const k = batas(efektif / w, -1, 1);
  seret.sec.style.transform = `translate3d(${(efektif * 0.6).toFixed(1)}px,0,${(-Math.abs(k) * 160).toFixed(1)}px) rotateY(${(k * 26).toFixed(2)}deg)`;
  seret.sec.style.opacity = (1 - Math.abs(k) * 0.35).toFixed(3);
  if (tujuan) {
    intip.dataset.sisi = dx < 0 ? 'kanan' : 'kiri';
    $('i', intip).className = ikonDari(tujuan);
    $('.d3-intip-teks', intip).textContent = LABEL[tujuan];
    intip.style.setProperty('--k', batas(Math.abs(dx) / (w * 0.22), 0, 1).toFixed(3));
    intip.classList.add('tampil');
  } else intip.classList.remove('tampil');
}, { passive: true });

function akhiriSeret() {
  if (!seret) return;
  const s = seret; seret = null;
  intip.classList.remove('tampil');
  if (s.kunci !== 'x' || !s.sec) return;
  const w = main.clientWidth || 360;
  const laju = Math.abs(s.dx) / Math.max(1, performance.now() - s.t);
  const i = URUTAN_TAB.indexOf(tabAktif);
  const d = s.dx < 0 ? 1 : -1;
  const lolos = (Math.abs(s.dx) > w * 0.22 || (laju > 0.45 && Math.abs(s.dx) > 40)) && URUTAN_TAB[i + d];
  if (lolos) { geser(d); return; }
  // kembali ke tempat dengan pegas
  s.sec.classList.remove('d3-seret');
  s.sec.classList.add('d3-pulih');
  s.sec.style.transform = ''; s.sec.style.opacity = '';
  setTimeout(() => s.sec.classList.remove('d3-pulih'), 450);
}
main.addEventListener('touchend', akhiriSeret, { passive: true });
main.addEventListener('touchcancel', akhiriSeret, { passive: true });

// ════════════════════════════════════════════════════════════════════
// 7. GYRO & PARALAKS
//   --px/--py : paralaks latar & HUD (gyro di HP, kursor di desktop), -1..1
//   --gx/--gy : kemiringan kartu (gyro saja), -1..1
// ════════════════════════════════════════════════════════════════════
let gyroHidup = sentuh && !gerakDikurangi && (perluIzinGyro ? localStorage.getItem(KUNCI_GYRO) === '1' : localStorage.getItem(KUNCI_GYRO) !== '0');
const target = { px: 0, py: 0, gx: 0, gy: 0 };
const kini = { px: 0, py: 0, gx: 0, gy: 0 };
let dasar = null, rafGerak = 0;

function sudutLayar() { return (screen.orientation && screen.orientation.angle) || window.orientation || 0; }
function padaOrientasi(e) {
  if (!gyroHidup || !efekHidup || e.beta == null || document.hidden) return;
  let b = e.beta, g = e.gamma;
  const a = sudutLayar();
  if (a === 90) [b, g] = [-g, b]; else if (a === -90 || a === 270) [b, g] = [g, -b]; else if (a === 180) [b, g] = [-b, -g];
  if (!dasar) dasar = { b, g };
  dasar.b += (b - dasar.b) * 0.006;                 // titik "lurus" ikut cara memegang HP, perlahan
  dasar.g += (g - dasar.g) * 0.006;
  const x = batas((g - dasar.g) / 16, -1, 1), y = batas((b - dasar.b) / 16, -1, 1);
  target.gx = target.px = x; target.gy = target.py = y;
  mulaiGerak();
}
function mulaiGerak() { if (!rafGerak) rafGerak = requestAnimationFrame(langkahGerak); }
function langkahGerak() {
  rafGerak = 0;
  let sisa = 0;
  for (const k of ['px', 'py', 'gx', 'gy']) {
    const d = target[k] - kini[k];
    kini[k] += d * 0.14;
    sisa = Math.max(sisa, Math.abs(d));
  }
  root.style.setProperty('--px', kini.px.toFixed(3));
  root.style.setProperty('--py', kini.py.toFixed(3));
  root.style.setProperty('--gx', kini.gx.toFixed(3));
  root.style.setProperty('--gy', kini.gy.toFixed(3));
  if (sisa > 0.002) mulaiGerak();
}
function nolkanGerak() { target.px = target.py = target.gx = target.gy = 0; mulaiGerak(); }

async function aturGyro(hidup, dariTombol) {
  if (hidup && perluIzinGyro && dariTombol) {
    try { hidup = (await DeviceOrientationEvent.requestPermission()) === 'granted'; } catch (_) { hidup = false; }
  }
  gyroHidup = hidup && !gerakDikurangi;
  if (dariTombol) localStorage.setItem(KUNCI_GYRO, gyroHidup ? '1' : '0');
  const t = $('[data-alat="gyro"]', hud);
  t.classList.toggle('nyala', gyroHidup);
  t.setAttribute('aria-pressed', String(gyroHidup));
  dasar = null;
  if (!gyroHidup) nolkanGerak();
}
addEventListener('deviceorientation', padaOrientasi);

if (mouse && !gerakDikurangi) {
  addEventListener('pointermove', (e) => {
    if (!efekHidup || e.pointerType !== 'mouse') return;
    target.px = (e.clientX / innerWidth - 0.5) * 2;
    target.py = (e.clientY / innerHeight - 0.5) * 2;
    mulaiGerak();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { target.px = target.py = 0; mulaiGerak(); });

  // Kartu miring mengikuti kursor + kilau
  let kartuAktif = null;
  const lepas = () => { if (kartuAktif) { kartuAktif.classList.remove('d3-miring'); kartuAktif = null; } };
  document.addEventListener('pointermove', (e) => {
    if (!efekHidup) return lepas();
    const k = e.target.closest && e.target.closest('.stat-card, .mini-tile');
    if (k !== kartuAktif) lepas();
    if (!k) return;
    const r = k.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    k.style.setProperty('--d3-ry', ((x - 0.5) * 18).toFixed(2) + 'deg');
    k.style.setProperty('--d3-rx', ((0.5 - y) * 14).toFixed(2) + 'deg');
    k.style.setProperty('--d3-sx', (x * 100).toFixed(1) + '%');
    k.style.setProperty('--d3-sy', (y * 100).toFixed(1) + '%');
    k.classList.add('d3-miring');
    kartuAktif = k;
  }, { passive: true });
  document.addEventListener('pointerleave', lepas);
}

// ════════════════════════════════════════════════════════════════════
// 7b. SUASANA MENGIKUTI JAM: pagi / siang / sore / malam (body[data-waktu])
//     Uji cepat: tambahkan ?waktu=malam (atau pagi/siang/sore) di alamat.
// ════════════════════════════════════════════════════════════════════
const WAKTU_PAKSA = new URLSearchParams(location.search).get('waktu');
function waktuSekarang(j) { return j >= 5 && j < 10 ? 'pagi' : j >= 10 && j < 15 ? 'siang' : j >= 15 && j < 18 ? 'sore' : 'malam'; }
function terapkanWaktu() {
  const w = /^(pagi|siang|sore|malam)$/.test(WAKTU_PAKSA || '') ? WAKTU_PAKSA : waktuSekarang(new Date().getHours());
  if (document.body.dataset.waktu !== w) document.body.dataset.waktu = w;
}
terapkanWaktu();
setInterval(terapkanWaktu, 60000);

// ════════════════════════════════════════════════════════════════════
// 7c. BURUNG PENGANTAR: saat permintaan baru masuk, kuntul membawa amplop
//     terbang ke kartu Inbox di roda → kartu bergetar & angka naik.
//     Uji manual dari konsol: window.d3UjiBurung()
// ════════════════════════════════════════════════════════════════════
let siapBurung = false, pendingLalu = null;
new MutationObserver(() => {                       // abaikan muatan data pertama setelah login
  if (main.style.display !== 'none' && !siapBurung && !kirimBurung._t) kirimBurung._t = setTimeout(() => { siapBurung = true; }, 7000);
}).observe(main, { attributes: true, attributeFilter: ['style'] });

function kirimBurung(jumlahBaru) {
  const kartu = $('.d3-rk[data-ke="inbox"]', roda);
  if (!efekHidup || !kartu || document.hidden) return;
  const tandai = () => {
    kartu.classList.remove('d3-terima'); void kartu.offsetWidth; kartu.classList.add('d3-terima');
    setTimeout(() => kartu.classList.remove('d3-terima'), 1600);
    const gel = document.createElement('div');
    gel.className = 'd3-gelembung';
    gel.textContent = jumlahBaru > 1 ? `+${jumlahBaru} permintaan baru` : '+1 permintaan baru';
    const r = kartu.getBoundingClientRect();
    gel.style.left = (r.left + r.width / 2) + 'px'; gel.style.top = (r.top - 8) + 'px';
    document.body.appendChild(gel);
    setTimeout(() => gel.remove(), 3200);
    getar([10, 60, 10]);
  };
  if (gerakDikurangi) { tandai(); return; }
  const b = document.createElement('div');
  b.className = 'd3-kurir';
  b.innerHTML = '<img src="assets/dasbor3d/burung-amplop.png?v=1" alt="" draggable="false">';
  document.body.appendChild(b);
  const r = kartu.getBoundingClientRect();
  const tx = r.left + r.width / 2 - 40, ty = r.top - 54;      // paruh/amplop tepat di atas kartu
  const sx = -120, sy = Math.max(40, ty - innerHeight * 0.45);
  const ex = innerWidth + 120, ey = sy - 40;
  const anim = b.animate([
    { transform: `translate(${sx}px,${sy}px) scale(.8)`, offset: 0 },
    { transform: `translate(${(sx + tx) / 2}px,${Math.min(sy, ty) - 60}px) scale(.95)`, offset: 0.3 },
    { transform: `translate(${tx}px,${ty}px) scale(1)`, offset: 0.55 },
    { transform: `translate(${tx + 6}px,${ty - 4}px) scale(1)`, offset: 0.66 },
    { transform: `translate(${ex}px,${ey}px) scale(.85)`, offset: 1 },
  ], { duration: 3600, easing: 'ease-in-out' });
  setTimeout(tandai, 3600 * 0.6);
  anim.onfinish = anim.oncancel = () => b.remove();
}
window.d3UjiBurung = () => kirimBurung(1);
const elPending = $('#stat-pending');
if (elPending) new MutationObserver(() => {
  const v = parseInt(elPending.textContent, 10);
  if (Number.isNaN(v)) return;
  if (siapBurung && pendingLalu != null && v > pendingLalu) kirimBurung(v - pendingLalu);
  pendingLalu = v;
}).observe(elPending, { childList: true, characterData: true, subtree: true });

// ════════════════════════════════════════════════════════════════════
// 7d. INBOX KOSONG → petani santai ngopi di gubuk
// ════════════════════════════════════════════════════════════════════
const kosong = $('#inbox-empty');
if (kosong) {
  const ilus = document.createElement('div');
  ilus.className = 'd3-santai-ilus';
  ilus.innerHTML = `<img src="assets/dasbor3d/gubuk-santai.png?v=1" alt="Petani santai ngopi di gubuk" loading="lazy" decoding="async">
    <b class="d3-santai-judul">Semua beres!</b><span class="d3-santai-ket"></span>`;
  kosong.appendChild(ilus);
  const periksa = () => {
    const teks = ($('p', kosong)?.textContent || '').trim();
    const santai = kosong.style.display !== 'none' && /^(Inbox kosong|Semua sudah dichat)/.test(teks);
    kosong.classList.toggle('d3-santai', santai);
    const ket = teks.startsWith('Inbox') ? 'Belum ada permintaan baru. Waktunya ngopi dulu ☕'
      : 'Semua permintaan sudah dichat. Tinggal menunggu balasan tamu 🌾';
    const elKet = $('.d3-santai-ket', ilus);
    if (santai && elKet.textContent !== ket) elKet.textContent = ket;      // hindari putaran observer
  };
  new MutationObserver(periksa).observe(kosong, { attributes: true, attributeFilter: ['style'], childList: true, subtree: true, characterData: true });
  periksa();
}

// ════════════════════════════════════════════════════════════════════
// 8. INFO HUD: salam, jam, angka ringkas
// ════════════════════════════════════════════════════════════════════
function segarkanInfo() {
  const now = new Date();
  $('.d3-salam', hud).textContent = `${SALAM(now.getHours())} · ${now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  $('[data-chip="jam"] b', hud).textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
  const tamu = $('#stat-today-pax'), pending = $('#stat-pending');
  $('[data-chip="tamu"] b', hud).textContent = (tamu ? tamu.textContent.trim() : '0') + ' tamu hari ini';
  const p = pending ? pending.textContent.trim() : '0';
  $('[data-chip="pending"] b', hud).textContent = p + ' permintaan';
  $('[data-chip="pending"]', hud).classList.toggle('panas', p !== '0');
}
segarkanInfo();
setInterval(segarkanInfo, 15000);
['#stat-today-pax', '#stat-pending', '#stat-month-total'].forEach((sel) => {
  const el = $(sel);
  if (!el) return;
  new MutationObserver(() => {
    segarkanInfo();
    if (!efekHidup || gerakDikurangi) return;
    el.classList.remove('d3-naik'); void el.offsetWidth; el.classList.add('d3-naik');
  }).observe(el, { childList: true, characterData: true, subtree: true });
});

// ════════════════════════════════════════════════════════════════════
// 9. SAKLAR EFEK
// ════════════════════════════════════════════════════════════════════
function terapkanEfek(hidup, simpan) {
  efekHidup = hidup;
  if (simpan) localStorage.setItem(KUNCI_EFEK, hidup ? '1' : '0');
  document.body.classList.toggle('d3-hidup', hidup);
  document.body.classList.toggle('d3-mati', !hidup);
  saklar.setAttribute('aria-checked', String(hidup));
  if (!hidup) nolkanGerak();
  else arahkanRoda(idxTab(tabAktif), true);
}

terapkanEfek(efekHidup, false);
aturGyro(gyroHidup, false);
segarkanJudul(false);
arahkanRoda(idxTab(tabAktif), true);
