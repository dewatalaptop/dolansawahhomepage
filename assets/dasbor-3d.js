// ════════════════════════════════════════════════════════════════════
// DASBOR 3D — lapisan tampilan untuk 5672231.html (Admin Dashboard)
//  • Pemandangan sawah 3D (Three.js) di hero tiap tab & di layar login;
//    kamera terbang ke sudut berbeda tiap menu, suasana ikut jam (pagi/siang/sore/malam).
//  • Gubug & Jimny dibuat dengan Sculta (assets/dasbor3d/*.sculta → *.glb).
//  • Penanda menu meluncur, dok navigasi bawah di HP, kartu miring 3D, transisi tab 3D.
// Tidak mengubah data/logika: switchTab asli hanya dibungkus. Semua efek bisa dimatikan
// lewat tombol "Efek 3D" di kaki sidebar (tersimpan per perangkat).
// ════════════════════════════════════════════════════════════════════

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
const GLTF_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm';
const KUNCI_EFEK = 'ds-efek-3d';
const KUNCI_CIUT = 'ds-hero-ciut';

const gerakDikurangi = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sentuh = matchMedia('(pointer: coarse)').matches;
const perangkatRendah = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency || 4) <= 2;
const modeRingan = sentuh || perangkatRendah;

const URUTAN_TAB = ['dashboard', 'inbox', 'reminders', 'audit', 'calendar', 'data', 'analysis'];
const LABEL_DOK = { dashboard: 'Beranda', inbox: 'Inbox', reminders: 'Pengingat', audit: 'Riwayat', calendar: 'Kalender', data: 'Data', analysis: 'Analisis' };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let efekHidup = localStorage.getItem(KUNCI_EFEK) !== '0';
let tabAktif = ($('.nav-item.active') || {}).dataset?.tab || 'dashboard';
let adegan = null;           // objek pemandangan 3D setelah dimuat
let memuatAdegan = null;     // Promise saat Three.js sedang diunduh

// ── Fase hari menurut jam lokal ─────────────────────────────────────
// ?fase=pagi|siang|sore|malam di URL memaksa suasana (untuk mencoba tampilan).
const faseUji = new URLSearchParams(location.search).get('fase');
function faseHari(j = new Date().getHours()) {
  if (['pagi', 'siang', 'sore', 'malam'].includes(faseUji)) return faseUji;
  if (j >= 5 && j < 10) return 'pagi';
  if (j >= 10 && j < 15) return 'siang';
  if (j >= 15 && j < 18) return 'sore';
  return 'malam';
}
const SALAM = { pagi: 'Selamat pagi', siang: 'Selamat siang', sore: 'Selamat sore', malam: 'Selamat malam' };

// ════════════════════════════════════════════════════════════════════
// 1. KERANGKA DOM: hero, latar login, saklar, peluncur, dok
// ════════════════════════════════════════════════════════════════════
const main = $('#main-content');
const loginOverlay = $('#login-overlay');

const hero = document.createElement('div');
hero.id = 'd3-hero';
hero.innerHTML = `
  <div class="d3-kanvas"></div>
  <div class="d3-info">
    <div class="d3-salam"></div>
    <div class="d3-judul"><i></i><span></span></div>
    <div class="d3-chip-baris">
      <span class="d3-chip" data-chip="tanggal"><i class="far fa-calendar"></i><b></b></span>
      <span class="d3-chip" data-chip="jam"><i class="far fa-clock"></i><b></b></span>
      <span class="d3-chip" data-chip="tamu"><i class="fas fa-users"></i><b></b></span>
      <span class="d3-chip" data-chip="pending"><i class="fas fa-inbox"></i><b></b></span>
    </div>
  </div>
  <button class="d3-tombol-hero" type="button" title="Ciutkan/lebarkan pemandangan" aria-label="Ciutkan atau lebarkan pemandangan"><i class="fas fa-compress-alt"></i></button>`;
main.insertBefore(hero, main.firstChild);
const heroKanvas = $('.d3-kanvas', hero);

if (localStorage.getItem(KUNCI_CIUT) === '1') hero.classList.add('ciut');
const tombolCiut = $('.d3-tombol-hero', hero);
function segarkanIkonCiut() {
  $('i', tombolCiut).className = hero.classList.contains('ciut') ? 'fas fa-expand-alt' : 'fas fa-compress-alt';
}
segarkanIkonCiut();
tombolCiut.addEventListener('click', () => {
  hero.classList.toggle('ciut');
  localStorage.setItem(KUNCI_CIUT, hero.classList.contains('ciut') ? '1' : '0');
  segarkanIkonCiut();
});

const loginLatar = document.createElement('div');
loginLatar.id = 'd3-login-latar';
loginOverlay.insertBefore(loginLatar, loginOverlay.firstChild);

// Saklar Efek 3D
const saklar = document.createElement('button');
saklar.type = 'button';
saklar.className = 'd3-saklar';
saklar.setAttribute('role', 'switch');
saklar.innerHTML = '<span><i class="fas fa-cube"></i>&nbsp; Efek 3D</span><span class="d3-tuas"></span>';
$('.sidebar-footer').insertBefore(saklar, $('.sidebar-footer').firstChild);
saklar.addEventListener('click', () => terapkanEfek(!efekHidup, true));

// Peluncur (penanda menu aktif yang meluncur)
const navMenu = $('.nav-menu');
const peluncur = document.createElement('div');
peluncur.className = 'd3-peluncur';
navMenu.insertBefore(peluncur, navMenu.firstChild);
navMenu.classList.add('d3-ada-peluncur');
function geserPeluncur() {
  const el = $('.nav-item.active', navMenu);
  if (!el || !el.offsetHeight) return;
  peluncur.style.left = el.offsetLeft + 'px';
  peluncur.style.right = 'auto';
  peluncur.style.width = el.offsetWidth + 'px';
  peluncur.style.height = el.offsetHeight + 'px';
  peluncur.style.transform = `translateY(${el.offsetTop}px)`;
  peluncur.classList.add('siap');
}
addEventListener('resize', geserPeluncur);
new MutationObserver(() => requestAnimationFrame(geserPeluncur)).observe($('#sidebar'), { attributes: true, attributeFilter: ['class'] });

// Dok navigasi bawah (HP tegak)
const dok = document.createElement('nav');
dok.id = 'd3-dok';
dok.setAttribute('aria-label', 'Menu cepat');
$$('.nav-item[data-tab]').forEach((nav) => {
  const tab = nav.dataset.tab;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'd3-dok-item';
  b.dataset.d3tab = tab;            // sengaja BUKAN data-tab agar tidak bentrok dengan querySelector halaman
  b.innerHTML = `<span class="d3-dok-ikon"><i class="${nav.querySelector('i').className}"></i></span>
    <span class="d3-dok-label">${LABEL_DOK[tab] || nav.textContent.trim()}</span><span class="d3-dok-badge"></span>`;
  b.addEventListener('click', () => window.switchTab(tab, nav));
  dok.appendChild(b);
});
document.body.appendChild(dok);
document.body.classList.add('d3-ada-dok');

// Cerminkan lencana (badge) jumlah ke dok
const PETA_BADGE = { inbox: '#sidebar-badge', reminders: '#reminder-badge' };
function salinBadge() {
  for (const [tab, sel] of Object.entries(PETA_BADGE)) {
    const asli = $(sel); const kopi = $(`.d3-dok-item[data-d3tab="${tab}"] .d3-dok-badge`, dok);
    if (!asli || !kopi) continue;
    const tampil = getComputedStyle(asli).display !== 'none' && asli.textContent.trim() !== '0' && asli.textContent.trim() !== '';
    kopi.textContent = asli.textContent.trim();
    kopi.style.display = tampil ? 'flex' : 'none';
  }
}
Object.values(PETA_BADGE).forEach((sel) => {
  const el = $(sel);
  if (el) new MutationObserver(salinBadge).observe(el, { attributes: true, childList: true, characterData: true, subtree: true });
});
salinBadge();

// ════════════════════════════════════════════════════════════════════
// 2. NAVIGASI: bungkus switchTab asli
// ════════════════════════════════════════════════════════════════════
function segarkanJudul(animasi) {
  const nav = $(`.nav-item[data-tab="${tabAktif}"]`);
  const judul = $('.d3-judul', hero);
  $('i', judul).className = nav ? nav.querySelector('i').className : 'fas fa-leaf';
  $('span', judul).textContent = nav ? nav.textContent.trim().replace(/\s*\d+$/, '') : '';
  if (animasi && !gerakDikurangi) { judul.classList.remove('ganti'); void judul.offsetWidth; judul.classList.add('ganti'); }
  $$('.d3-dok-item', dok).forEach((b) => b.classList.toggle('active', b.dataset.d3tab === tabAktif));
}

const switchTabAsli = window.switchTab;
window.switchTab = function (tabId, el) {
  const lama = URUTAN_TAB.indexOf(tabAktif), baru = URUTAN_TAB.indexOf(tabId);
  document.body.classList.toggle('d3-arah-naik', baru >= 0 && lama >= 0 && baru < lama);
  const hasil = switchTabAsli.apply(this, arguments);
  tabAktif = tabId;
  segarkanJudul(true);
  requestAnimationFrame(geserPeluncur);
  if (adegan) adegan.terbangKe(tabId);
  return hasil;
};

// ════════════════════════════════════════════════════════════════════
// 3. INFO HERO: salam, tanggal, jam, angka ringkas
// ════════════════════════════════════════════════════════════════════
function segarkanInfo() {
  const now = new Date();
  $('.d3-salam', hero).textContent = SALAM[faseHari(now.getHours())] + ' 👋';
  $('[data-chip="tanggal"] b', hero).textContent = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
  $('[data-chip="jam"] b', hero).textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const tamu = $('#stat-today-pax'), pending = $('#stat-pending');
  $('[data-chip="tamu"] b', hero).textContent = (tamu ? tamu.textContent : '0') + ' tamu hari ini';
  $('[data-chip="pending"] b', hero).textContent = (pending ? pending.textContent : '0') + ' permintaan';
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
// 4. KARTU MIRING 3D (hanya mouse/trackpad)
// ════════════════════════════════════════════════════════════════════
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !gerakDikurangi) {
  let kartuAktif = null;
  const lepas = () => { if (kartuAktif) { kartuAktif.classList.remove('d3-miring'); kartuAktif = null; } };
  document.addEventListener('pointermove', (e) => {
    if (!efekHidup) return lepas();
    const k = e.target.closest && e.target.closest('.stat-card, .mini-tile');
    if (k !== kartuAktif) lepas();
    if (!k) return;
    if (!k.querySelector(':scope > .d3-kilau')) {
      const s = document.createElement('span'); s.className = 'd3-kilau'; k.appendChild(s);
    }
    const r = k.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    k.style.setProperty('--d3-ry', ((x - 0.5) * 16).toFixed(2) + 'deg');
    k.style.setProperty('--d3-rx', ((0.5 - y) * 12).toFixed(2) + 'deg');
    k.style.setProperty('--d3-gx', (x * 100).toFixed(1) + '%');
    k.style.setProperty('--d3-gy', (y * 100).toFixed(1) + '%');
    k.classList.add('d3-miring');
    kartuAktif = k;
  }, { passive: true });
  document.addEventListener('pointerleave', lepas);
}

// ════════════════════════════════════════════════════════════════════
// 5. PEMANDANGAN SAWAH 3D
// ════════════════════════════════════════════════════════════════════
const PALET = {
  pagi:  { atas: 0x7cc6f0, cakrawala: 0xffe2b8, mentari: 0xffd9a0, kuat: 2.4, langit: 0xcfeeff, tanah: 0x6a8f4a, hemi: 1.0, tinggi: 16, arah: 1, malam: false },
  siang: { atas: 0x4aa8e8, cakrawala: 0xd8f0ff, mentari: 0xfff6e0, kuat: 2.8, langit: 0xd6f1ff, tanah: 0x6a8f4a, hemi: 1.1, tinggi: 58, arah: 1, malam: false },
  sore:  { atas: 0x6f8fd0, cakrawala: 0xffb27a, mentari: 0xffa060, kuat: 2.2, langit: 0xffd9b8, tanah: 0x5d7a40, hemi: 0.8, tinggi: 12, arah: -1, malam: false },
  malam: { atas: 0x101d40, cakrawala: 0x3a5288, mentari: 0xb8ccff, kuat: 1.0, langit: 0x5a70a8, tanah: 0x22331f, hemi: 0.75, tinggi: 42, arah: -1, malam: true },
};

// Sudut kamera tiap menu. 'ikut' = mengikuti Jimny, 'orbit' = berputar pelan (layar login).
const PANDANGAN = {
  dashboard: { pos: [0, 15, 36], lihat: [0, 2, -8] },
  inbox:     { pos: [8.5, 4.6, 9.5], lihat: [0, 2.2, 0] },
  reminders: { ikut: true },
  audit:     { pos: [-26, 9, 6], lihat: [0, 3, -16] },
  calendar:  { pos: [0.01, 40, 9], lihat: [0, 0, -2] },
  data:      { pos: [-12, 3.2, 19], lihat: [6, 3, -22] },
  analysis:  { pos: [28, 15, -2], lihat: [-4, 5, -26] },
  login:     { orbit: true },
};

async function bangunAdegan() {
  const THREE = await import(THREE_URL);
  const { GLTFLoader } = await import(GLTF_URL);

  const uji = document.createElement('canvas');
  if (!(uji.getContext('webgl2') || uji.getContext('webgl'))) throw new Error('WebGL tidak tersedia');

  const renderer = new THREE.WebGLRenderer({ antialias: !modeRingan, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, modeRingan ? 1.25 : 1.5));
  renderer.shadowMap.enabled = !modeRingan;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const kanvas = renderer.domElement;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2, 0.5, 700);
  const waktu = { value: 0 };

  // ── Langit gradien ──
  const langitMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { atas: { value: new THREE.Color() }, bawah: { value: new THREE.Color() } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 atas; uniform vec3 bawah; varying float h; void main(){ gl_FragColor = vec4(mix(bawah, atas, pow(clamp(h*1.4+0.05,0.,1.),0.7)),1.); }',
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), langitMat));
  scene.fog = new THREE.Fog(0xffffff, 45, 190);

  // Bintang (malam)
  const bintangGeo = new THREE.BufferGeometry();
  const bp = [];
  for (let i = 0; i < 400; i++) {
    const t = Math.random() * Math.PI * 2, u = 0.08 + Math.random() * 0.9;
    const r = 450, y = r * u, rr = Math.sqrt(r * r - y * y);
    bp.push(Math.cos(t) * rr, y, Math.sin(t) * rr);
  }
  bintangGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const bintang = new THREE.Points(bintangGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  scene.add(bintang);

  // Matahari/bulan berpendar
  const pendar = document.createElement('canvas'); pendar.width = pendar.height = 128;
  const pg = pendar.getContext('2d'); const grad = pg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,.9)'); grad.addColorStop(0.5, 'rgba(255,255,255,.25)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  pg.fillStyle = grad; pg.fillRect(0, 0, 128, 128);
  const teksPendar = new THREE.CanvasTexture(pendar);
  const surya = new THREE.Sprite(new THREE.SpriteMaterial({ map: teksPendar, fog: false, depthWrite: false, transparent: true }));
  surya.scale.set(60, 60, 1);
  scene.add(surya);

  // ── Cahaya ──
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1);
  scene.add(hemi);
  const mentari = new THREE.DirectionalLight(0xffffff, 2.5);
  mentari.castShadow = !modeRingan;
  mentari.shadow.mapSize.set(1024, 1024);
  Object.assign(mentari.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
  mentari.shadow.bias = -0.0008;
  scene.add(mentari, mentari.target);

  // ── Tanah & pematang ──
  const lambert = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...extra });
  const tanah = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), lambert(0x76b35c));
  tanah.rotation.x = -Math.PI / 2; tanah.receiveShadow = true;
  scene.add(tanah);

  const matSawah = lambert(0x5f8f43), matAir = new THREE.MeshPhongMaterial({ color: 0x8cc4d8, shininess: 90, specular: 0xffffff, flatShading: true });
  const matLumpur = lambert(0x8a6a44);
  const petak = [];           // { x, z, w, d, y, air }
  const PUSAT_JALAN = [0, 3], RX = 14.5, RZ = 9.5;
  const dekatJalan = (x, z) => Math.abs(Math.hypot((x - PUSAT_JALAN[0]) / RX, (z - PUSAT_JALAN[1]) / RZ) - 1) * 11 < 1.6;

  // Petak datar di depan
  for (let x = -40; x < 40; x += 8) {
    for (let z = -5; z < 26; z += 7) {
      const cx = x + 4, cz = z + 3.5;
      if (Math.abs(cx) < 6 && Math.abs(cz) < 6) continue;           // halaman gubug
      petak.push({ x: cx, z: cz, w: 7.4, d: 6.4, y: 0, air: Math.random() < 0.18 });
    }
  }
  // Terasering di belakang
  for (let r = 1; r <= 6; r++) {
    const y = r * 1.15, z = -9 - (r - 1) * 5.6, geser = (r % 2) * 4;
    const tebing = new THREE.Mesh(new THREE.BoxGeometry(110, y + 1, 5.6), matLumpur);
    tebing.position.set(0, (y - 1) / 2, z); tebing.receiveShadow = true;
    scene.add(tebing);
    const pinggir = new THREE.Mesh(new THREE.BoxGeometry(110, 0.25, 0.5), lambert(0x6fa652));
    pinggir.position.set(0, y + 0.08, z + 2.6); scene.add(pinggir);
    for (let x = -54 + geser; x < 52; x += 9) {
      petak.push({ x: x + 4.5, z, w: 8.5, d: 4.8, y, air: Math.random() < 0.22 });
    }
  }
  const geoPetak = new THREE.PlaneGeometry(1, 1); geoPetak.rotateX(-Math.PI / 2);
  for (const p of petak) {
    const m = new THREE.Mesh(geoPetak, p.air ? matAir : matSawah);
    m.scale.set(p.w, 1, p.d); m.position.set(p.x, p.y + 0.03, p.z); m.receiveShadow = true;
    scene.add(m);
  }

  // ── Padi bergoyang (instanced + shader angin) ──
  const geoPadi = new THREE.ConeGeometry(0.22, 0.7, 5); geoPadi.translate(0, 0.35, 0);
  const matPadi = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  matPadi.onBeforeCompile = (sh) => {
    sh.uniforms.uWaktu = waktu;
    sh.vertexShader = 'uniform float uWaktu;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 akar = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float tinggiP = position.y;
      transformed.x += sin(uWaktu * 1.7 + akar.x * 0.32 + akar.z * 0.21) * 0.16 * tinggiP;
      transformed.z += cos(uWaktu * 1.2 + akar.x * 0.17) * 0.07 * tinggiP;`);
  };
  const jarak = modeRingan ? 1.2 : 0.85;
  const titik = [];
  for (const p of petak) {
    if (p.air) continue;
    const emas = Math.random() < 0.25;
    for (let x = p.x - p.w / 2 + 0.4; x < p.x + p.w / 2 - 0.3; x += jarak) {
      for (let z = p.z - p.d / 2 + 0.4; z < p.z + p.d / 2 - 0.3; z += jarak) {
        const jx = x + (Math.random() - 0.5) * 0.35, jz = z + (Math.random() - 0.5) * 0.35;
        if (p.y === 0 && dekatJalan(jx, jz)) continue;
        titik.push([jx, p.y, jz, emas]);
      }
    }
  }
  const padi = new THREE.InstancedMesh(geoPadi, matPadi, titik.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), v3 = new THREE.Vector3(), warna = new THREE.Color();
  titik.forEach(([x, y, z, emas], i) => {
    const sk = 0.75 + Math.random() * 0.5;
    q.setFromAxisAngle(v3.set(0, 1, 0), Math.random() * Math.PI);
    m4.compose(v3.set(x, y, z), q, s3.set(sk, sk * (0.8 + Math.random() * 0.5), sk));
    padi.setMatrixAt(i, m4);
    warna.setHSL(emas ? 0.13 + Math.random() * 0.02 : 0.24 + Math.random() * 0.06, emas ? 0.75 : 0.55, emas ? 0.55 : 0.36 + Math.random() * 0.1);
    padi.setColorAt(i, warna);
  });
  scene.add(padi);

  // ── Jalan tanah melingkar ──
  const kurva = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * Math.PI * 2;
    return new THREE.Vector3(PUSAT_JALAN[0] + Math.cos(t) * RX, 0, PUSAT_JALAN[1] + Math.sin(t) * RZ);
  }), true);
  const jalan = new THREE.Mesh(new THREE.TubeGeometry(kurva, 120, 1.1, 6, true), lambert(0xc9a46e));
  jalan.scale.y = 0.04; jalan.position.y = 0.04; jalan.receiveShadow = true;
  scene.add(jalan);

  // ── Pohon (instanced) & pegunungan ──
  const geoBatang = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 5); geoBatang.translate(0, 1.1, 0);
  const geoDaun = new THREE.IcosahedronGeometry(1.6, 0); geoDaun.translate(0, 3.1, 0);
  const posPohon = [];
  for (let i = 0; i < (modeRingan ? 26 : 44); i++) {
    const sisi = i % 2 ? 1 : -1;
    posPohon.push([sisi * (40 + Math.random() * 14), 0, -40 + Math.random() * 70]);
  }
  for (let i = 0; i < 10; i++) posPohon.push([-36 + i * 8 + Math.random() * 3, 6.9, -38.5 - Math.random() * 1.2]);
  posPohon.push([-7, 0, -3], [6.5, 0, -4.5], [-8, 0, 6]);
  const batang = new THREE.InstancedMesh(geoBatang, lambert(0x6b4a2b), posPohon.length);
  const daun = new THREE.InstancedMesh(geoDaun, lambert(0xffffff), posPohon.length);
  posPohon.forEach(([x, y, z], i) => {
    const sk = 0.8 + Math.random() * 0.7;
    m4.compose(v3.set(x, y, z), q.setFromAxisAngle(s3.set(0, 1, 0), Math.random() * 6), s3.set(sk, sk, sk));
    batang.setMatrixAt(i, m4); daun.setMatrixAt(i, m4);
    daun.setColorAt(i, warna.setHSL(0.27 + Math.random() * 0.08, 0.5, 0.3 + Math.random() * 0.1));
  });
  batang.castShadow = daun.castShadow = true;
  scene.add(batang, daun);

  const matGunung = lambert(0x5a7f8f);
  [[-70, 34, 42], [-20, 44, 52], [40, 38, 46], [95, 30, 40], [-120, 26, 38]].forEach(([x, h, r], i) => {
    const g = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7 + i), matGunung);
    g.position.set(x, h / 2 - 2, -140 - (i % 2) * 18); g.rotation.y = i;
    scene.add(g);
  });

  // ── Awan ──
  const awan = [];
  const matAwan = lambert(0xffffff, { transparent: true, opacity: 0.95 });
  const geoAwan = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const b = new THREE.Mesh(geoAwan, matAwan);
      b.scale.set(3 + Math.random() * 3, 1.8 + Math.random(), 2.5 + Math.random() * 2);
      b.position.set(j * 3.4 - 5, Math.random(), Math.random() * 2);
      g.add(b);
    }
    g.position.set(-120 + i * 36, 28 + Math.random() * 14, -50 - Math.random() * 60);
    g.userData.laju = 0.6 + Math.random() * 0.8;
    awan.push(g); scene.add(g);
  }

  // ── Layangan ──
  const geoLayang = new THREE.BufferGeometry();
  geoLayang.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, -0.75, 0, 0, 0, -1.2, 0, 0, 1, 0, 0, -1.2, 0, 0.75, 0, 0], 3));
  geoLayang.computeVertexNormals();
  const layangan = new THREE.Mesh(geoLayang, new THREE.MeshLambertMaterial({ color: 0xe76f51, side: THREE.DoubleSide }));
  scene.add(layangan);
  const tali = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  scene.add(tali);

  // ── Kunang-kunang / serbuk sari ──
  const nKunang = modeRingan ? 90 : 170;
  const kunangPos = new Float32Array(nKunang * 3), kunangDasar = [];
  for (let i = 0; i < nKunang; i++) {
    const d = [(Math.random() - 0.5) * 60, 0.6 + Math.random() * 5, -20 + Math.random() * 42, Math.random() * 10];
    kunangDasar.push(d);
  }
  const geoKunang = new THREE.BufferGeometry();
  geoKunang.setAttribute('position', new THREE.BufferAttribute(kunangPos, 3));
  const matKunang = new THREE.PointsMaterial({ color: 0xfff1a8, size: 0.28, map: teksPendar, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const kunang = new THREE.Points(geoKunang, matKunang);
  scene.add(kunang);

  // ── Gubug & Jimny (model Sculta) ──
  const loader = new GLTFLoader();
  const muatGlb = (url) => new Promise((ok, gagal) => loader.load(url, (g) => ok(g.scene), undefined, gagal));
  const siapkan = (obj) => obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const dasarUrl = new URL('./dasbor3d/', import.meta.url).href;

  const halaman = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6, 0.3, 10), lambert(0x88b866));
  halaman.position.y = 0.15; halaman.receiveShadow = true; scene.add(halaman);
  const lentera = new THREE.PointLight(0xffb45a, 0, 14, 2);
  lentera.position.set(0, 2.5, 0); scene.add(lentera);
  const bolaLampu = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
  bolaLampu.position.copy(lentera.position); scene.add(bolaLampu);

  let jimny = null;
  const kakiJimny = new THREE.Group(); scene.add(kakiJimny);
  const sorotJimny = new THREE.Sprite(new THREE.SpriteMaterial({ map: teksPendar, color: 0xfff0c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sorotJimny.scale.set(3, 3, 1); sorotJimny.position.set(0, 1, 2.2); kakiJimny.add(sorotJimny);

  Promise.all([muatGlb(dasarUrl + 'gubug.glb'), muatGlb(dasarUrl + 'jimny.glb')]).then(([g, j]) => {
    siapkan(g); g.position.y = 0.3; g.rotation.y = 0.35; scene.add(g);
    siapkan(j); j.rotation.y = -Math.PI / 2; j.scale.setScalar(0.85); kakiJimny.add(j); jimny = j;
  }).catch((e) => console.warn('[dasbor-3d] model gagal dimuat', e));

  // ── Suasana menurut jam ──
  let faseKini = null;
  function terapkanFase(f) {
    if (f === faseKini) return; faseKini = f;
    const p = PALET[f];
    langitMat.uniforms.atas.value.set(p.atas);
    langitMat.uniforms.bawah.value.set(p.cakrawala);
    scene.fog.color.set(p.cakrawala);
    hemi.color.set(p.langit); hemi.groundColor.set(p.tanah); hemi.intensity = p.hemi;
    mentari.color.set(p.mentari); mentari.intensity = p.kuat;
    const el = THREE.MathUtils.degToRad(p.tinggi);
    const arah = new THREE.Vector3(p.arah * Math.cos(el) * 0.8, Math.sin(el), -Math.cos(el) * 0.6).normalize();
    mentari.position.copy(arah).multiplyScalar(80); mentari.target.position.set(0, 0, -5);
    surya.position.copy(arah).multiplyScalar(420).setY(Math.max(arah.y * 420, 40));
    surya.material.color.set(p.malam ? 0xdfe8ff : p.mentari);
    surya.scale.setScalar(p.malam ? 34 : 70);
    bintang.visible = p.malam;
    lentera.intensity = p.malam ? 40 : 0;
    bolaLampu.visible = p.malam;
    sorotJimny.visible = p.malam;
    matKunang.opacity = p.malam ? 1 : 0.35;
    matKunang.color.set(p.malam ? 0xfff1a8 : 0xffffff);
    matKunang.size = p.malam ? 0.34 : 0.16;
    matAwan.color.set(p.malam ? 0x56658a : f === 'sore' ? 0xffd2b0 : 0xffffff);
    matGunung.color.set(p.malam ? 0x24324c : f === 'sore' ? 0x8a7a92 : 0x5a7f8f);
    matAir.color.set(p.malam ? 0x2c4a78 : f === 'sore' ? 0xf0b890 : 0x8cc4d8);
  }
  terapkanFase(faseHari());

  // ── Kamera & perpindahan ──
  const posKam = new THREE.Vector3(0, 15, 36), lihatKam = new THREE.Vector3(0, 2, -8);
  const dari = { pos: posKam.clone(), lihat: lihatKam.clone() };
  let pandangan = PANDANGAN.dashboard, mulaiTransisi = -1, sudutOrbit = 0.6;
  const DURASI = 1.7;
  const tmpPos = new THREE.Vector3(), tmpLihat = new THREE.Vector3(), maju = new THREE.Vector3();
  const tikus = { x: 0, y: 0, hx: 0, hy: 0 };
  addEventListener('pointermove', (e) => { tikus.x = e.clientX / innerWidth - 0.5; tikus.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  function sasaran(t, out1, out2) {
    if (pandangan.ikut && jimny) {
      kakiJimny.getWorldDirection(maju);
      out1.copy(kakiJimny.position).addScaledVector(maju, -9).add(v3.set(0, 3.6, 0));
      out2.copy(kakiJimny.position).addScaledVector(maju, 3).add(v3.set(0, 0.9, 0));
    } else if (pandangan.orbit) {
      out1.set(Math.sin(sudutOrbit) * 32, 11 + Math.sin(t * 0.1) * 2, Math.cos(sudutOrbit) * 32 - 4);
      out2.set(0, 2.5, -4);
    } else {
      const v = pandangan.pos ? pandangan : PANDANGAN.dashboard;
      out1.set(...v.pos); out2.set(...v.lihat);
    }
  }
  const lunak = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function terbangKe(nama, langsung) {
    pandangan = PANDANGAN[nama] || PANDANGAN.dashboard;
    dari.pos.copy(posKam); dari.lihat.copy(lihatKam);
    mulaiTransisi = langsung || gerakDikurangi ? -1 : jam.getElapsedTime();
    if (langsung || gerakDikurangi) sasaran(jam.getElapsedTime(), posKam, lihatKam);
    mintaGambar();
  }

  // ── Tuan rumah kanvas (hero / login) & ukuran ──
  let tuan = null, tampak = true;
  const ro = new ResizeObserver(() => ukur());
  function ukur() {
    if (!tuan) return;
    const w = tuan.clientWidth, h = tuan.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect > 2.6 ? 26 : camera.aspect > 1.4 ? 40 : 55;
    camera.updateProjectionMatrix();
    mintaGambar();
  }
  function pindahTuan(baru, namaPandangan) {
    if (tuan === baru) return;
    if (tuan) ro.unobserve(tuan);
    tuan = baru;
    if (!baru) return;
    baru.appendChild(kanvas);
    ro.observe(baru);
    ukur();
    terbangKe(namaPandangan, true);
  }
  const io = new IntersectionObserver((e) => { tampak = e[0].isIntersecting; mintaGambar(); });
  io.observe(hero);

  // ── Putaran gambar (dibatasi fps, berhenti saat tak terlihat) ──
  const jam = new THREE.Clock();
  const fpsMaks = modeRingan ? 24 : 30;
  let terakhir = 0, berjalan = false, idRaf = 0, tJimny = 0.1;
  function mintaGambar() { if (!berjalan && hidupkah()) { berjalan = true; idRaf = requestAnimationFrame(langkah); } }
  function hidupkah() {
    if (!efekHidup || !tuan || document.hidden) return false;
    if (tuan === heroKanvas && !tampak) return false;
    return true;
  }
  function langkah(ms) {
    if (!hidupkah()) { berjalan = false; return; }
    idRaf = requestAnimationFrame(langkah);
    const batasFps = hero.classList.contains('ciut') && tuan === heroKanvas ? 12 : fpsMaks;
    if (ms - terakhir < 1000 / batasFps - 2) return;
    const dt = Math.min(0.1, (ms - terakhir) / 1000); terakhir = ms;
    const t = jam.getElapsedTime();
    waktu.value = t;
    if (!gerakDikurangi) gerak(t, dt);
    renderer.render(scene, camera);
    if (gerakDikurangi) { berjalan = false; cancelAnimationFrame(idRaf); }
  }

  function gerak(t, dt) {
    if ((Math.floor(t) % 60) === 0) terapkanFase(faseHari());
    // Jimny keliling
    tJimny = (tJimny + dt * 0.018) % 1;
    const p = kurva.getPointAt(tJimny), p2 = kurva.getPointAt((tJimny + 0.01) % 1);
    kakiJimny.position.set(p.x, 0.06 + Math.abs(Math.sin(t * 9)) * 0.04, p.z);
    kakiJimny.lookAt(p2.x, kakiJimny.position.y, p2.z);
    // awan, layangan, kunang-kunang
    for (const a of awan) { a.position.x += a.userData.laju * dt; if (a.position.x > 140) a.position.x = -140; }
    layangan.position.set(5 + Math.sin(t * 0.6) * 1.6, 13 + Math.sin(t * 0.9) * 0.8, -6 + Math.cos(t * 0.5));
    layangan.rotation.set(0.3, Math.sin(t * 0.7) * 0.3, Math.sin(t * 1.3) * 0.25);
    const tp = tali.geometry.attributes.position;
    tp.setXYZ(0, layangan.position.x, layangan.position.y - 1, layangan.position.z); tp.setXYZ(1, 1.5, 0.6, 1.5); tp.needsUpdate = true;
    for (let i = 0; i < nKunang; i++) {
      const [x, y, z, f] = kunangDasar[i];
      kunangPos[i * 3] = x + Math.sin(t * 0.4 + f) * 1.4;
      kunangPos[i * 3 + 1] = y + Math.sin(t * 0.9 + f * 2) * 0.5;
      kunangPos[i * 3 + 2] = z + Math.cos(t * 0.35 + f) * 1.4;
    }
    geoKunang.attributes.position.needsUpdate = true;
    // kamera
    if (pandangan.orbit) sudutOrbit += dt * 0.045;
    sasaran(t, tmpPos, tmpLihat);
    if (mulaiTransisi >= 0) {
      const k = Math.min(1, (t - mulaiTransisi) / DURASI), e = lunak(k);
      posKam.lerpVectors(dari.pos, tmpPos, e); lihatKam.lerpVectors(dari.lihat, tmpLihat, e);
      if (k >= 1) mulaiTransisi = -1;
    } else {
      const f = pandangan.ikut ? 1 - Math.exp(-dt * 4) : 1;
      posKam.lerp(tmpPos, f); lihatKam.lerp(tmpLihat, f);
    }
    tikus.hx += (tikus.x - tikus.hx) * 0.05; tikus.hy += (tikus.y - tikus.hy) * 0.05;
    camera.position.copy(posKam).add(v3.set(tikus.hx * 2.2, -tikus.hy * 1.2, 0));
    camera.lookAt(lihatKam);
  }

  document.addEventListener('visibilitychange', mintaGambar);
  return { pindahTuan, terbangKe, mintaGambar, hentikan: () => { cancelAnimationFrame(idRaf); berjalan = false; } };
}

// ── Menentukan di mana kanvas tampil ────────────────────────────────
function tampil(el) { return el && getComputedStyle(el).display !== 'none'; }
function aturTuan() {
  if (!adegan) return;
  if (!efekHidup) { adegan.pindahTuan(null); adegan.hentikan(); return; }
  if (tampil(loginOverlay)) adegan.pindahTuan(loginLatar, 'login');
  else if (tampil(main)) adegan.pindahTuan(heroKanvas, tabAktif);
  adegan.mintaGambar();
}
const pengamatTampil = new MutationObserver(aturTuan);
[loginOverlay, main].forEach((el) => pengamatTampil.observe(el, { attributes: true, attributeFilter: ['style', 'class'] }));

function siapkanAdegan() {
  if (adegan || memuatAdegan) return memuatAdegan;
  memuatAdegan = bangunAdegan().then((a) => { adegan = a; aturTuan(); }).catch((e) => {
    console.warn('[dasbor-3d] pemandangan 3D dimatikan:', e && e.message);
    hero.classList.add('tanpa-gl');
  });
  return memuatAdegan;
}

// ════════════════════════════════════════════════════════════════════
// 6. SAKLAR EFEK
// ════════════════════════════════════════════════════════════════════
function terapkanEfek(hidup, simpan) {
  efekHidup = hidup;
  if (simpan) localStorage.setItem(KUNCI_EFEK, hidup ? '1' : '0');
  document.body.classList.toggle('d3-hidup', hidup);
  document.body.classList.toggle('d3-mati', !hidup);
  saklar.setAttribute('aria-checked', String(hidup));
  if (hidup) siapkanAdegan(); else if (adegan) aturTuan();
  aturTuan();
}

terapkanEfek(efekHidup, false);
segarkanJudul(false);
requestAnimationFrame(geserPeluncur);
