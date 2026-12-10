// ════════════════════════════════════════════════════════════════════
// DASBOR 3D v2 — UI 3D futuristik untuk 5672231.html (Admin Dashboard)
//  • Tiap menu = "slide" panel kaca; pindah menu berputar 3D (maju/mundur).
//  • HP: geser kiri/kanan untuk pindah slide (panel ikut jari), gyro memiringkan
//    kartu, HUD & latar (paralaks). Desktop: kursor menggantikan gyro, panah ← →.
//  • Ikhtisar "Semua menu": carousel kartu 3D dengan angka langsung.
//  • Latar cerah menenangkan: mentari bernapas, awan, ombak sawah, serbuk melayang (CSS murni).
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
  const butir = Array.from({ length: 14 }, (_, i) =>
    `<i style="--x:${(i * 37 + 11) % 100}%;--d:${16 + (i * 7) % 14}s;--t:-${(i * 5.3) % 20}s;--s:${4 + (i * 3) % 6}px"></i>`).join('');
  r.innerHTML = `
    <div class="d3-mentari"></div>
    <div class="d3-cahaya d3-c1"></div><div class="d3-cahaya d3-c2"></div><div class="d3-cahaya d3-c3"></div>
    <div class="d3-awan d3-a1"></div><div class="d3-awan d3-a2"></div><div class="d3-awan d3-a3"></div>
    <div class="d3-butir">${butir}</div>
    <div class="d3-sawah"><div class="d3-ombak d3-o1"></div><div class="d3-ombak d3-o2"></div><div class="d3-ombak d3-o3"></div></div>`;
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
    <div class="d3-titik">${URUTAN_TAB.map((t) => `<button type="button" data-ke="${t}" aria-label="${LABEL[t]}" title="${LABEL[t]}"></button>`).join('')}</div>
    <div class="d3-hud-alat">
      <button type="button" class="d3-alat" data-alat="ikhtisar" title="Semua menu (tampilan 3D)"><i class="fas fa-layer-group"></i><span>Semua menu</span></button>
      <button type="button" class="d3-alat" data-alat="gyro" title="Gyro: miringkan HP untuk efek 3D"><i class="fas fa-mobile-screen"></i><span>Gyro</span></button>
    </div>
  </div>
  <div class="d3-pindai"></div>`;
main.insertBefore(hud, main.firstChild);
if (!sentuh) $('[data-alat="gyro"]', hud).hidden = true;

$$('.d3-panah', hud).forEach((b) => b.addEventListener('click', () => geser(+b.dataset.arah)));
$$('.d3-titik button', hud).forEach((b) => b.addEventListener('click', () => keTab(b.dataset.ke)));
$('[data-chip="pending"]', hud).addEventListener('click', () => keTab('inbox'));
$('[data-alat="ikhtisar"]', hud).addEventListener('click', () => bukaIkhtisar());
$('[data-alat="gyro"]', hud).addEventListener('click', () => aturGyro(!gyroHidup, true));

// ════════════════════════════════════════════════════════════════════
// 3. SIDEBAR: penanda meluncur + saklar efek
// ════════════════════════════════════════════════════════════════════
const saklar = document.createElement('button');
saklar.type = 'button';
saklar.className = 'd3-saklar';
saklar.setAttribute('role', 'switch');
saklar.innerHTML = '<span><i class="fas fa-cube"></i>&nbsp; Efek 3D</span><span class="d3-tuas"></span>';
$('.sidebar-footer').insertBefore(saklar, $('.sidebar-footer').firstChild);
saklar.addEventListener('click', () => terapkanEfek(!efekHidup, true));

const navMenu = $('.nav-menu');
const peluncur = document.createElement('div');
peluncur.className = 'd3-peluncur';
navMenu.insertBefore(peluncur, navMenu.firstChild);
navMenu.classList.add('d3-ada-peluncur');
function geserPeluncur() {
  const el = $('.nav-item.active', navMenu);
  if (!el || !el.offsetHeight) return;
  peluncur.style.left = el.offsetLeft + 'px';
  peluncur.style.width = el.offsetWidth + 'px';
  peluncur.style.height = el.offsetHeight + 'px';
  peluncur.style.transform = `translateY(${el.offsetTop}px)`;
  peluncur.classList.add('siap');
}
addEventListener('resize', geserPeluncur);
new MutationObserver(() => requestAnimationFrame(geserPeluncur)).observe($('#sidebar'), { attributes: true, attributeFilter: ['class'] });

// ════════════════════════════════════════════════════════════════════
// 4. DOK NAVIGASI BAWAH (HP tegak)
// ════════════════════════════════════════════════════════════════════
const dok = document.createElement('nav');
dok.id = 'd3-dok';
dok.setAttribute('aria-label', 'Menu cepat');
URUTAN_TAB.forEach((tab) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'd3-dok-item';
  b.dataset.d3tab = tab;            // sengaja BUKAN data-tab agar tidak bentrok dengan querySelector halaman
  b.innerHTML = `<span class="d3-dok-ikon"><i class="${ikonDari(tab)}"></i></span>
    <span class="d3-dok-label">${LABEL[tab]}</span><span class="d3-dok-badge"></span>`;
  b.addEventListener('click', () => keTab(tab));
  dok.appendChild(b);
});
document.body.appendChild(dok);

// Lencana jumlah → dok & ikhtisar
const PETA_BADGE = { inbox: '#sidebar-badge', reminders: '#reminder-badge' };
function nilaiBadge(tab) {
  const asli = $(PETA_BADGE[tab] || '#tidak-ada');
  if (!asli) return '';
  const t = asli.textContent.trim();
  return getComputedStyle(asli).display !== 'none' && t !== '0' ? t : '';
}
function salinBadge() {
  for (const tab of Object.keys(PETA_BADGE)) {
    const kopi = $(`.d3-dok-item[data-d3tab="${tab}"] .d3-dok-badge`, dok);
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
  $$('.d3-titik button', hud).forEach((b) => b.classList.toggle('aktif', b.dataset.ke === tabAktif));
  $('.d3-panah[data-arah="-1"]', hud).disabled = i <= 0;
  $('.d3-panah[data-arah="1"]', hud).disabled = i >= URUTAN_TAB.length - 1;
  if (animasi && efekHidup && !gerakDikurangi) { judul.classList.remove('ganti'); void judul.offsetWidth; judul.classList.add('ganti'); }
  $$('.d3-dok-item', dok).forEach((b) => b.classList.toggle('active', b.dataset.d3tab === tabAktif));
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
  requestAnimationFrame(geserPeluncur);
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
  if (ikhtisar.classList.contains('buka')) { if (e.key === 'Escape') tutupIkhtisar(); return; }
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
  if (!efekHidup || gerakDikurangi || e.touches.length !== 1 || ikhtisar.classList.contains('buka')) return;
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
    const k = e.target.closest && e.target.closest('.stat-card, .mini-tile, .d3-ik-kartu');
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
// 8. IKHTISAR "SEMUA MENU" — carousel kartu 3D
// ════════════════════════════════════════════════════════════════════
const ikhtisar = document.createElement('div');
ikhtisar.id = 'd3-ikhtisar';
ikhtisar.setAttribute('role', 'dialog');
ikhtisar.setAttribute('aria-label', 'Semua menu');
ikhtisar.innerHTML = `
  <div class="d3-ik-kepala"><div><b>Semua menu</b><span>Geser untuk melihat, ketuk kartu untuk membuka</span></div>
    <button type="button" class="d3-ik-tutup" aria-label="Tutup"><i class="fas fa-times"></i></button></div>
  <div class="d3-ik-rel">${URUTAN_TAB.map((t, i) => `
    <button type="button" class="d3-ik-kartu" data-ke="${t}">
      <span class="d3-ik-no">${String(i + 1).padStart(2, '0')}</span>
      <span class="d3-ik-ikon"><i class="${ikonDari(t)}"></i></span>
      <span class="d3-ik-nama">${judulDari(t)}</span>
      <span class="d3-ik-ket">${KET[t]}</span>
      <span class="d3-ik-angka"></span>
    </button>`).join('')}</div>`;
document.body.appendChild(ikhtisar);
const rel = $('.d3-ik-rel', ikhtisar);
$('.d3-ik-tutup', ikhtisar).addEventListener('click', () => tutupIkhtisar());
ikhtisar.addEventListener('click', (e) => { if (e.target === ikhtisar || e.target === rel) tutupIkhtisar(); });
$$('.d3-ik-kartu', ikhtisar).forEach((k) => k.addEventListener('click', () => {
  tutupIkhtisar(); keTab(k.dataset.ke);
}));

function angkaIkhtisar(t) {
  const teks = (sel) => ($(sel)?.textContent || '0').trim();
  switch (t) {
    case 'dashboard': return `${teks('#stat-today-pax')} tamu hari ini`;
    case 'inbox': return `${teks('#stat-pending')} menunggu`;
    case 'reminders': { const v = nilaiBadge('reminders'); return v ? `${v} perlu dikirim` : 'Semua beres'; }
    case 'calendar': return `${teks('#stat-month-total')} reservasi bulan ini`;
    default: return '';
  }
}
function putarRel() {
  const r = rel.getBoundingClientRect(), tengah = r.left + r.width / 2;
  let terdekat = null, jarak = 1e9;
  const kartu = $$('.d3-ik-kartu', rel);
  kartu.forEach((k) => {
    const b = k.getBoundingClientRect();
    const d = (b.left + b.width / 2 - tengah) / b.width;   // jarak dari tengah, satuan lebar kartu
    const dd = batas(d, -2.5, 2.5);
    k.style.setProperty('--putar', `translateZ(${(-Math.abs(dd) * 140).toFixed(1)}px) rotateY(${batas(-dd * 40, -62, 62).toFixed(2)}deg)`);
    k.style.opacity = (1 - Math.min(Math.abs(dd), 2.5) * 0.24).toFixed(3);
    k.style.zIndex = String(100 - Math.round(Math.abs(dd) * 10));
    if (Math.abs(d) < jarak) { jarak = Math.abs(d); terdekat = k; }
  });
  kartu.forEach((k) => k.classList.toggle('tengah', k === terdekat));
}
let rafRel = 0;
rel.addEventListener('scroll', () => { if (!rafRel) rafRel = requestAnimationFrame(() => { rafRel = 0; putarRel(); }); }, { passive: true });
rel.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { rel.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

function bukaIkhtisar() {
  $$('.d3-ik-kartu', rel).forEach((k) => {
    $('.d3-ik-angka', k).textContent = angkaIkhtisar(k.dataset.ke);
    k.classList.toggle('sekarang', k.dataset.ke === tabAktif);
  });
  ikhtisar.classList.add('buka');
  document.body.classList.add('d3-ikhtisar-buka');
  const aktif = $(`.d3-ik-kartu[data-ke="${tabAktif}"]`, rel);
  requestAnimationFrame(() => {
    rel.scrollLeft = aktif.offsetLeft - (rel.clientWidth - aktif.offsetWidth) / 2;
    putarRel();
    aktif.focus({ preventScroll: true });
  });
}
function tutupIkhtisar() {
  ikhtisar.classList.remove('buka');
  document.body.classList.remove('d3-ikhtisar-buka');
}
ikhtisar.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const kartu = $$('.d3-ik-kartu', rel), i = kartu.findIndex((k) => k.classList.contains('tengah'));
  const n = kartu[batas(i + (e.key === 'ArrowRight' ? 1 : -1), 0, kartu.length - 1)];
  n.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); n.focus({ preventScroll: true });
  e.preventDefault(); e.stopPropagation();
});

// ════════════════════════════════════════════════════════════════════
// 9. INFO HUD: salam, jam, angka ringkas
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
// 10. SAKLAR EFEK
// ════════════════════════════════════════════════════════════════════
function terapkanEfek(hidup, simpan) {
  efekHidup = hidup;
  if (simpan) localStorage.setItem(KUNCI_EFEK, hidup ? '1' : '0');
  document.body.classList.toggle('d3-hidup', hidup);
  document.body.classList.toggle('d3-mati', !hidup);
  document.body.classList.toggle('d3-ada-dok', hidup);
  saklar.setAttribute('aria-checked', String(hidup));
  if (!hidup) { nolkanGerak(); tutupIkhtisar(); }
  requestAnimationFrame(geserPeluncur);
}

terapkanEfek(efekHidup, false);
aturGyro(gyroHidup, false);
segarkanJudul(false);
requestAnimationFrame(geserPeluncur);
