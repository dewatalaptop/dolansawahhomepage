// Layar TV Sawah Senja — daftar pesanan SIAP DIAMBIL + QR ke halaman pelanggan. Hanya membaca Firestore.
//   sawahSenjaSiap/{id} { nama, item?, status: "dibuat" | "siap" | "diambil", dibuat, siap? }
// ?demo = contoh data bergerak (tanpa Firestore) · ?ringan = matikan animasi latar (untuk TV/box yang lambat)
import { sekarang, sinkron, awalHari, menit, jamKini, tanggalKini, jamWIB } from "./waktu.js";
const Q = new URLSearchParams(location.search), DEMO = Q.has("demo");
const COL = "sawahSenjaSiap", BATAS = 500, PER = 8, GANTI_HAL = 9000, BARU_MNT = 2, SOROT_MS = 6500;
if (Q.has("ringan")) document.documentElement.classList.add("ringan");

const S = { siap: [], nDibuat: 0, loaded: false, online: navigator.onLine, synced: DEMO, err: "", seen: new Map(), shown: new Set(), page: 0, sound: false, queue: [], spotOn: false, lastCount: -1 };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toD = (t) => (t && t.toDate ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : null);
const mnt = menit;   // jam server (lihat waktu.js), bukan jam TV box yang bisa salah
const lalu = (d) => { const m = mnt(d); return m < 1 ? "baru saja" : m < 60 ? `${m} mnt lalu` : `${Math.floor(m / 60)} jam lalu`; };
const inisial = (n) => String(n).trim().split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w.match(/[a-z0-9]/i)[0]).join("").toUpperCase() || "?";
const WARNA = ["#2F8F46", "#E8742A", "#3BA55C", "#D9622B", "#1E7A3D", "#F29A38"];
const warna = (n) => { let h = 0; for (const c of String(n).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return WARNA[h % WARNA.length]; };
const ukur = (n, a, b) => (n.length > b ? "l2" : n.length > a ? "l1" : "");

// ---------- skala panggung 1920×1080 ----------
const fit = () => document.documentElement.style.setProperty("--s", Math.min(innerWidth / 1920, innerHeight / 1080));
addEventListener("resize", fit); fit();

// ---------- latar: ilustrasi sawah senja (dibuat di Gemini) + lapisan animasi SVG ----------
// tv-latar.webp 1920×1080: matahari di (372, 326) r≈170. Di atasnya: sinar berputar, cahaya berdenyut, awan, burung,
// kilau angin menyapu sawah, kunang-kunang, lampu gantung.
function scene() {
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);   // acak tetap agar tampilan konsisten
  const W = 1920, sunX = 372, sunY = 326;
  const cloud = (y, s, d, o, op) => `<g class="cloud" style="--d:${d}s;--o:${o}s"><g transform="translate(0 ${y}) scale(${s})" fill="#FFE9C9" opacity="${op}"><ellipse cx="120" cy="40" rx="120" ry="30"/><ellipse cx="70" cy="24" rx="60" ry="34"/><ellipse cx="150" cy="14" rx="72" ry="42"/><ellipse cx="220" cy="34" rx="70" ry="30"/></g></g>`;
  let rays = ""; for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, b = a + 0.06; rays += `<path d="M0 0 L${(Math.cos(a) * 1300).toFixed(0)} ${(Math.sin(a) * 1300).toFixed(0)} L${(Math.cos(b) * 1300).toFixed(0)} ${(Math.sin(b) * 1300).toFixed(0)}Z"/>`; }
  let flies = ""; for (let k = 0; k < 22; k++) flies += `<circle class="fly" cx="${(rnd() * W).toFixed(0)}" cy="${(640 + rnd() * 380).toFixed(0)}" r="${(9 + rnd() * 9).toFixed(0)}" fill="url(#tvFly)" style="--d:${(6 + rnd() * 6).toFixed(1)}s;--o:${(-rnd() * 10).toFixed(1)}s;--x:${((rnd() - .5) * 120).toFixed(0)}px"/>`;
  let bulbs = "", wire = "M-20 6";
  for (let s = 0; s < 4; s++) { const x0 = -20 + s * 490, x1 = x0 + 490; wire += ` Q${x0 + 245} 70 ${x1} 6`; for (let k = 1; k < 8; k++) { const t = k / 8, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + 245) + t * t * x1, y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 70 + t * t * 6; bulbs += `<g class="bulb" style="--o:${(-rnd() * 2.4).toFixed(2)}s"><circle cx="${x.toFixed(0)}" cy="${(y + 14).toFixed(0)}" r="16" fill="url(#tvBulb)"/><circle cx="${x.toFixed(0)}" cy="${(y + 12).toFixed(0)}" r="6.5" fill="${k % 3 === 0 ? "#9EF08A" : "#FFE38A"}"/></g>`; } }
  return `<img class="bgimg" src="tv-latar.webp" alt="" decoding="async">
  <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"><defs>
    <radialGradient id="tvGlow"><stop offset="0" stop-color="#FFF6D2" stop-opacity=".7"/><stop offset=".35" stop-color="#FFDB8A" stop-opacity=".3"/><stop offset="1" stop-color="#FFB255" stop-opacity="0"/></radialGradient>
    <radialGradient id="tvFly"><stop offset="0" stop-color="#FFFBD8"/><stop offset=".3" stop-color="#FFE873" stop-opacity=".85"/><stop offset="1" stop-color="#FFD23F" stop-opacity="0"/></radialGradient>
    <radialGradient id="tvBulb"><stop offset="0" stop-color="#FFF3B0" stop-opacity=".9"/><stop offset="1" stop-color="#FFC45E" stop-opacity="0"/></radialGradient>
    <linearGradient id="tvSweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF4C8" stop-opacity="0"/><stop offset=".5" stop-color="#FFF4C8" stop-opacity=".22"/><stop offset="1" stop-color="#FFF4C8" stop-opacity="0"/></linearGradient>
    <linearGradient id="tvVig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5A1E08" stop-opacity=".35"/><stop offset=".18" stop-color="#5A1E08" stop-opacity="0"/><stop offset=".78" stop-color="#0B2A17" stop-opacity="0"/><stop offset="1" stop-color="#0B2A17" stop-opacity=".45"/></linearGradient>
  </defs>
  <g transform="translate(${sunX} ${sunY})"><g class="rays" fill="#FFF3CF" opacity=".13">${rays}</g></g>
  <circle class="glow" cx="${sunX}" cy="${sunY}" r="420" fill="url(#tvGlow)"/>
  ${cloud(120, 1.1, 150, -20, .55)}${cloud(230, .8, 120, -70, .45)}${cloud(80, .6, 100, -45, .45)}${cloud(300, 1.3, 180, -130, .35)}
  <g class="flock" style="--o:-8s">${[0, 1, 2, 3].map((k) => `<path class="bird" style="animation-delay:${k * .12}s" d="M${k * 46} ${(k % 2) * 18} q12 -12 24 0 q12 -12 24 0" stroke="#5E220C" stroke-width="4" fill="none" stroke-linecap="round" transform="translate(0 200)"/>`).join("")}</g>
  <g class="flock" style="--o:-30s">${[0, 1, 2].map((k) => `<path class="bird" style="animation-delay:${k * .15}s" d="M${k * 38} ${(k % 2) * 14} q10 -10 20 0 q10 -10 20 0" stroke="#5E220C" stroke-width="3.5" fill="none" stroke-linecap="round" transform="translate(0 120)"/>`).join("")}</g>
  <rect class="sweep" x="-700" y="480" width="700" height="600" fill="url(#tvSweep)"/>
  <rect width="1920" height="1080" fill="url(#tvVig)"/>
  ${flies}
  <path d="${wire}" stroke="#3B2414" stroke-width="3" fill="none"/>${bulbs}
  </svg>`;
}
$("#scene").innerHTML = scene();

// ---------- pita berjalan ----------
const PESAN = ["📱 <b>Scan QR</b> di layar ini untuk memantau status pesananmu dari HP", "🔔 HP-mu akan berbunyi saat pesananmu siap", "🍽️ Saat namamu muncul di <b>Siap Diambil</b>, silakan ambil di konter", "✍️ Ketik nama yang kamu sebutkan ke kasir, lalu pilih pesananmu", "🌾 Terima kasih telah bersantap di <b>Sawah Senja</b>, Dolan Sawah"];
const satu = PESAN.map((p) => `<span>${p}</span>`).join("");
$("#tk").innerHTML = satu + satu;

// ---------- jam ----------
function jam() {
  $("#clock").textContent = jamKini();
  $("#date").textContent = tanggalKini();
}
jam(); setInterval(jam, 5000);
const liveChip = () => { const on = S.online && S.synced, el = $("#live"); el.className = "live" + (on ? "" : " off"); el.innerHTML = `<i></i>${DEMO ? "Contoh" : on ? "Langsung" : S.online ? "Menyambung…" : "Offline"}`; };

// ---------- data ----------
function setList(rows) {
  const L = rows.map((r) => ({ ...r, dibuat: toD(r.dibuat), siap: toD(r.siap) })).filter((r) => r.nama);
  S.siap = L.filter((r) => r.status === "siap").sort((a, b) => (b.siap || 0) - (a.siap || 0));
  S.nDibuat = L.filter((r) => r.status === "dibuat").length;
  const fresh = [];
  for (const r of L) { const o = S.seen.get(r.id); if (S.loaded && r.status === "siap" && o !== "siap") fresh.push(r); S.seen.set(r.id, r.status); }
  const first = !S.loaded; S.loaded = true;
  if (first) S.siap.forEach((r) => S.shown.add(r.id));   // saat pertama dibuka: tanpa animasi masuk beruntun
  render(); if (fresh.length) sorot(fresh);
}
async function live() {
  try {
    const [{ initializeApp }, F] = await Promise.all([import("https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js"), import("https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js")]);
    const app = initializeApp({ apiKey: "AIzaSyCiBe6t2_26DflR3W7TbDf4HwDI5Hh0TI4", authDomain: "ai-app-builder-7bf8e.firebaseapp.com", projectId: "ai-app-builder-7bf8e" }, "tv");
    const db = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
    await sinkron(); jam(); setInterval(() => sinkron().then(jam), 30 * 60000);
    let unsub = null, day = 0;
    const sub = () => {   // aturan baca mewajibkan filter "hari ini" (WIB, jam server); ganti langganan saat tengah malam
      const d0 = awalHari(); if (+d0 === day) return; day = +d0; if (unsub) unsub();
      // terbaru dulu: di hari sangat ramai (> BATAS pesanan) yang terpotong adalah pesanan lama, bukan yang baru masuk
      unsub = F.onSnapshot(F.query(F.collection(db, COL), F.where("dibuat", ">=", F.Timestamp.fromDate(d0)), F.orderBy("dibuat", "desc"), F.limit(BATAS)), { includeMetadataChanges: true }, (snap) => {
        S.synced = !snap.metadata.fromCache; S.err = ""; liveChip(); setList(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
      }, (e) => { console.error(e); S.err = "Gagal memuat data. Halaman akan mencoba lagi."; S.loaded = true; render(); setTimeout(() => location.reload(), 60000); });
    };
    sub(); setInterval(sub, 60000);
  } catch (e) { console.error(e); S.err = "Tidak tersambung ke internet. Mencoba lagi…"; S.loaded = true; render(); setTimeout(() => location.reload(), 30000); }
}
function demo() {
  const N = ["Budi", "Sari Ayu", "Rina", "Pak Joko", "Dimas", "Nadia", "Keluarga Hartono", "Wulan", "Agus", "Meja 7 · Fajar", "Citra", "Bayu", "Bu Ratna", "Yoga"];
  const M = ["2× Sate Taichan, 1× Es Teh", "1× Nasi Bakar Ayam", "1× Mix Platter, 2× Jeruk Hangat", "2× Sate Maranggi", "1× Gorengan Saus Kacang", "1× Nasi Goreng Bakar Ati, 1× Kopi"];
  const now = Date.now(); let rows = N.map((nama, i) => ({ id: "d" + i, nama, item: M[i % M.length], status: i < 6 ? "siap" : "dibuat", dibuat: new Date(now - (40 - i * 2) * 60000), siap: i < 6 ? new Date(now - (6 - i) * 2.5 * 60000) : null }));
  const n = Number(Q.get("demo")); if (n >= 0 && Q.get("demo") !== "") rows = rows.map((r, i) => ({ ...r, status: i < n ? "siap" : "dibuat", siap: i < n ? new Date(now - (n - i) * 60000) : null }));
  setList(rows); let k = 6;
  if (!Q.has("diam")) setInterval(() => { rows = rows.map((r) => ({ ...r })); const r = rows[k % rows.length]; if (r.status === "dibuat") { r.status = "siap"; r.siap = new Date(); } else { r.status = "diambil"; } k++; setList(rows); }, 9000);
}

// ---------- tampilan kanan ----------
function render(flip) {
  if (!S.loaded) return;
  const n = S.siap.length, pages = Math.max(1, Math.ceil(n / PER)); if (S.page >= pages) S.page = 0;
  const vis = S.siap.slice(S.page * PER, S.page * PER + PER), one = n <= 4;
  const cook = `<span class="cook"><span class="pan">🍳<i></i><i></i><i></i></span>Sedang dimasak <b>${S.nDibuat}</b></span>`;
  let body;
  if (!n) body = `<div class="empty"><div class="ill"><div class="steam"><i></i><i></i><i></i></div><img class="dish" src="tv-makanan.webp" alt=""></div>
      <b>${S.nDibuat ? "Dapur sedang memasak…" : "Selamat datang di Sawah Senja"}</b>
      <span>${S.nDibuat ? `Ada <b>${S.nDibuat} pesanan</b> sedang disiapkan. Nama pemesan akan muncul di sini saat pesanan siap diambil.` : "Pesanan yang sudah siap akan tampil di sini. Scan QR di kiri untuk memantau pesananmu dari HP."}</span></div>`;
  else {
    let i = 0;
    body = `<div class="list ${one ? "one" : ""}" id="list">${vis.map((r) => {
      const isNew = mnt(r.siap) < BARU_MNT, enter = !S.shown.has(r.id); S.shown.add(r.id);
      return `<article class="cd ${isNew ? "new" : ""} ${enter ? "enter" : ""}" style="--i:${enter ? i++ : 0}">
        <span class="av" style="--c:${warna(r.nama)}">${esc(inisial(r.nama))}</span>
        <div class="ct"><h3 class="${one ? ukur(r.nama, 18, 24) : ukur(r.nama, 12, 17)}">${esc(r.nama)}</h3><p><b>✓ ${lalu(r.siap)}</b>${r.item ? ` · ${esc(r.item)}` : ""}</p></div>
        ${isNew ? `<span class="rb">BARU</span>` : `<span class="tick">✓</span>`}
      </article>`;
    }).join("")}</div>
    <div class="rf"><span>Tidak ada namamu? Pesanan mungkin masih dimasak. Pantau lewat QR di kiri.</span>${pages > 1 ? `<span class="dots">${Array.from({ length: pages }, (_, k) => `<i class="${k === S.page ? "on" : ""}"></i>`).join("")}</span>` : ""}</div>`;
  }
  $("#right").innerHTML = `<div class="rh"><h2><span class="dot"></span>Siap Diambil</h2><span class="cnt ${S.lastCount !== -1 && S.lastCount !== n ? "pop" : ""}">${n}</span>${cook}</div>
    <p class="rsub">Namamu muncul di sini? Silakan ambil pesananmu di konter 🍽️</p>${S.err ? `<div class="err">${esc(S.err)}</div>` : ""}${body}`;
  S.lastCount = n;
  if (flip) { const l = $("#list"); if (l) l.classList.add("flip"); }
}
// ganti halaman dengan pewaktu tetap: pembaruan data (sering di jam sibuk) tidak boleh mengulang hitungannya
setInterval(() => { const pages = Math.ceil(S.siap.length / PER); if (pages > 1 && !S.spotOn) { S.page = (S.page + 1) % pages; render(true); } }, GANTI_HAL);
setInterval(() => { if (!S.spotOn) render(); }, 30000);   // perbarui "x mnt lalu" dan tanda BARU

// ---------- sorotan pesanan baru siap ----------
function sorot(fresh) {
  S.queue.push(fresh); if (!S.spotOn) nextSpot();
}
function nextSpot() {
  // gabungkan semua yang mengantre jadi satu sorotan (tidak menumpuk puluhan detik), dan lewati yang sudah diambil/dibatalkan
  const ada = new Set(S.siap.map((r) => r.id)), grp = [];
  while (S.queue.length) for (const r of S.queue.shift()) if (ada.has(r.id) && !grp.some((x) => x.id === r.id)) grp.push(r);
  if (!grp.length) { S.spotOn = false; return; }
  S.spotOn = true; const sp = $("#spot"), first = grp[0];
  const cf = Array.from({ length: 46 }, (_, i) => `<i style="--x:${(i * 37) % 100};--c:${["#E8742A", "#3BA55C", "#FFC23F", "#F29A38", "#2F8F46"][i % 5]};--d:${(2.2 + (i % 7) * .25).toFixed(2)}s;--o:${((i % 9) * .12).toFixed(2)}s;--r:${(i % 2 ? 1 : -1) * (240 + i * 13)}deg"></i>`).join("");
  sp.innerHTML = `<div class="spc"><div class="cf" aria-hidden="true">${cf}</div><div class="sfood"><img src="tv-makanan.webp" alt=""><span class="pf l">🎉</span><span class="pf r">🎉</span></div><span class="spk">✓ PESANAN SIAP DIAMBIL</span>
    ${grp.length === 1 ? `<h2 class="${ukur(first.nama, 9, 15)}">${esc(first.nama)}</h2>${first.item ? `<p class="spm">${esc(first.item)}</p>` : ""}`
      : `<div class="more">${grp.slice(0, 8).map((r) => `<span>${esc(r.nama)}</span>`).join("")}${grp.length > 8 ? `<span>+${grp.length - 8}</span>` : ""}</div>`}
    <div class="spa">🍽️ Silakan ambil di konter</div></div>`;
  sp.hidden = false; sp.classList.remove("out"); chime(2);
  setTimeout(() => { sp.classList.add("out"); setTimeout(() => { sp.hidden = true; sp.innerHTML = ""; render(); nextSpot(); }, 500); }, grp.length === 1 ? SOROT_MS : SOROT_MS + 1500);
}
let AC = null;
function chime(n) {
  if (!S.sound) return;
  try { AC = AC || new AudioContext(); if (AC.state === "suspended") AC.resume(); const t = AC.currentTime;
    for (let k = 0; k < n; k++) [784, 988, 1319].forEach((hz, i) => { const o = AC.createOscillator(), g = AC.createGain(), s = t + k * 0.6 + i * 0.13; o.type = "sine"; o.frequency.value = hz; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.25, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.5); o.connect(g).connect(AC.destination); o.start(s); o.stop(s + 0.55); });
  } catch (e) { /* abaikan */ }
}

// ---------- TV: suara, layar penuh, layar tetap menyala, kursor tersembunyi ----------
let wl = null; async function wake() { try { if ("wakeLock" in navigator && !wl) { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); } } catch (e) { /* abaikan */ } }
function aktifkan() {
  if (!S.sound) { S.sound = true; chime(1); }
  $("#tap").classList.add("gone");
  const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
  wake();
}
addEventListener("pointerdown", aktifkan); addEventListener("keydown", (e) => { if (["Enter", " ", "OK", "Select"].includes(e.key) || e.keyCode === 13) aktifkan(); });
setTimeout(() => $("#tap").classList.add("gone"), 45000);
let mt = null; addEventListener("mousemove", () => { document.body.classList.add("mouse"); clearTimeout(mt); mt = setTimeout(() => document.body.classList.remove("mouse"), 3000); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wake(); });
wake();
addEventListener("online", () => { S.online = true; liveChip(); }); addEventListener("offline", () => { S.online = false; liveChip(); });
// muat ulang otomatis pukul 04.00 agar TV selalu memakai versi terbaru
setInterval(() => { const h = jamWIB(); if (h >= 4 && h < 4.02 && performance.now() > 120000) location.reload(); }, 50000);

liveChip();
if (DEMO) demo(); else live();
window.__tv = S;
