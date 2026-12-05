// Layar TV Sawah Senja — daftar pesanan SIAP DIAMBIL + QR ke halaman pelanggan. Hanya membaca Firestore.
//   sawahSenjaSiap/{id} { nama, item?, status: "dibuat" | "siap" | "diambil", dibuat, siap? }
// ?demo = contoh data bergerak (tanpa Firestore) · ?ringan = matikan animasi latar (untuk TV/box yang lambat)
import { sekarang, sinkron, awalHari, menit, jamKini, tanggalKini, jamWIB } from "./waktu.js";
const Q = new URLSearchParams(location.search), DEMO = Q.has("demo");
const COL = "sawahSenjaSiap", BATAS = 500, PER = 8, GANTI_HAL = 9000, BARU_MNT = 2, SOROT_MS = 6500;
if (Q.has("ringan")) document.documentElement.classList.add("ringan");
// Cadangan otomatis: bila TV tetap < 30 fps, matikan animasi latar (QR, daftar, sorotan tetap bergerak). ?penuh = jangan otomatis.
if (!Q.has("ringan") && !Q.has("penuh")) setTimeout(() => {
  let n = 0; const t0 = performance.now();
  const f = (t) => { n++; if (t - t0 < 6000) requestAnimationFrame(f); else { const fps = n / ((t - t0) / 1000); window.__tvFps = Math.round(fps); if (fps < 30) { document.documentElement.classList.add("ringan"); console.info("Layar TV: mode ringan otomatis (" + Math.round(fps) + " fps)"); } } };
  requestAnimationFrame(f);
}, 5000);

const S = { seenK: new Map(), siap: [], nDibuat: 0, loaded: false, online: navigator.onLine, synced: DEMO, err: "", seen: new Map(), shown: new Set(), page: 0, sound: false, queue: [], spotOn: false, lastCount: -1 };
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

// ---------- latar: ilustrasi sawah senja (dibuat di Gemini) + lapisan animasi ----------
// PENTING untuk smart TV (LG webOS dsb.): setiap animasi adalah ELEMEN HTML terpisah yang hanya digeser/diskalakan/
// dipudarkan (transform/opacity) → dikerjakan chip grafis tanpa menggambar ulang. Jangan menganimasikan isi SVG,
// box-shadow, filter, atau background-position: itu memaksa gambar ulang layar penuh tiap bingkai (patah-patah).
// tv-latar.webp 1920×1080: matahari di (372, 326).
function scene() {
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);   // acak tetap agar tampilan konsisten
  const W = 1920, sunX = 372, sunY = 326, RW = 1500, RH = 1100;
  let rays = ""; for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, b = a + 0.06; rays += `<path d="M0 0 L${(Math.cos(a) * 1300).toFixed(0)} ${(Math.sin(a) * 1300).toFixed(0)} L${(Math.cos(b) * 1300).toFixed(0)} ${(Math.sin(b) * 1300).toFixed(0)}Z"/>`; }
  const cloud = (y, s, d, o, op) => `<div class="lyr cloud" style="top:${y}px;--d:${d}s;--o:${o}s"><svg viewBox="0 0 300 80" width="${Math.round(300 * s)}" height="${Math.round(80 * s)}"><g fill="#FFE9C9" opacity="${op}"><ellipse cx="120" cy="46" rx="120" ry="30"/><ellipse cx="70" cy="30" rx="60" ry="30"/><ellipse cx="150" cy="34" rx="72" ry="34"/><ellipse cx="220" cy="46" rx="70" ry="28"/></g></svg></div>`;
  const flock = (top, n, gap, w, o) => `<div class="lyr flock" style="top:${top}px;--o:${o}s">${Array.from({ length: n }, (_, k) => `<i class="lyr bird" style="left:${k * gap}px;top:${(k % 2) * 16}px;animation-delay:${(k * .13).toFixed(2)}s"><svg viewBox="0 0 48 16" width="${w}" height="${Math.round(w / 3)}"><path d="M2 14 q11 -12 22 0 q11 -12 22 0" stroke="#5E220C" stroke-width="3.6" fill="none" stroke-linecap="round"/></svg></i>`).join("")}</div>`;
  let flies = ""; for (let k = 0; k < 14; k++) { const sz = Math.round(18 + rnd() * 16); flies += `<i class="lyr fly" style="left:${(rnd() * W).toFixed(0)}px;top:${(640 + rnd() * 360).toFixed(0)}px;width:${sz}px;height:${sz}px;--d:${(6 + rnd() * 6).toFixed(1)}s;--o:${(-rnd() * 10).toFixed(1)}s;--x:${((rnd() - .5) * 120).toFixed(0)}px"></i>`; }
  // lampu gantung: kabel + bola lampu statis; kelip = dua lapisan cahaya (ganjil/genap) yang bergantian memudar
  let wire = "M-20 6", cores = "", g1 = "", g2 = "";
  for (let s = 0; s < 4; s++) { const x0 = -20 + s * 490, x1 = x0 + 490; wire += ` Q${x0 + 245} 70 ${x1} 6`;
    for (let k = 1; k < 8; k++) { const t = k / 8, x = ((1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + 245) + t * t * x1).toFixed(0), y = ((1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 70 + t * t * 6);
      const glow = `<circle cx="${x}" cy="${(y + 14).toFixed(0)}" r="17" fill="url(#tvBulb)"/>`; if ((s * 8 + k) % 2) g1 += glow; else g2 += glow;
      cores += `<circle cx="${x}" cy="${(y + 12).toFixed(0)}" r="6.5" fill="${k % 3 === 0 ? "#9EF08A" : "#FFE38A"}"/>`; } }
  const defs = (id) => `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#FFF3B0" stop-opacity=".95"/><stop offset="1" stop-color="#FFC45E" stop-opacity="0"/></radialGradient></defs>`;
  return `<img class="bgimg" src="tv-latar.webp" alt="" decoding="async">
  <div class="lyr rays" style="left:${sunX - RW / 2}px;top:${sunY - RH / 2}px;width:${RW}px;height:${RH}px"><svg viewBox="${-RW / 2} ${-RH / 2} ${RW} ${RH}" width="${RW}" height="${RH}"><g fill="#FFF3CF" opacity=".13">${rays}</g></svg></div>
  <div class="lyr glow" style="left:${sunX - 420}px;top:${sunY - 420}px"></div>
  ${cloud(120, 1.1, 150, -20, .55)}${cloud(230, .8, 120, -70, .45)}${cloud(80, .6, 100, -45, .45)}${cloud(300, 1.3, 180, -130, .35)}
  ${flock(200, 4, 46, 48, -8)}${flock(120, 3, 38, 40, -30)}
  <div class="lyr sweep"></div>
  <div class="vig"></div>
  ${flies}
  <svg class="lamp" viewBox="0 0 1920 96" width="1920" height="96"><path d="${wire}" stroke="#3B2414" stroke-width="3" fill="none"/>${cores}</svg>
  <div class="lyr bulbs b1"><svg viewBox="0 0 1920 96" width="1920" height="96">${defs("tvB1").replace(' id="tvB1"', ' id="tvB1"')}${g1.replaceAll("#tvBulb", "#tvB1")}</svg></div>
  <div class="lyr bulbs b2"><svg viewBox="0 0 1920 96" width="1920" height="96">${defs("tvB2")}${g2.replaceAll("#tvBulb", "#tvB2")}</svg></div>`;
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
  for (const r of L) { const o = S.seen.get(r.id), kp = S.seenK.get(r.id), ke = r.panggilKe || 1;
    if (S.loaded && r.status === "siap" && (o !== "siap" || (kp && ke > kp))) fresh.push(r);   // baru siap, atau petugas menekan "Panggil lagi"
    S.seen.set(r.id, r.status); S.seenK.set(r.id, ke); }
  S.semua = L; siapkanNama(L.filter((r) => r.status === "dibuat"));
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

// ---------- suara panggilan ----------
// [Pesanan atas nama][Andi][sudah bisa diambil di counter pengambilan.] → [Kami ulangi.] → kalimat yang sama.
// Server (sawahSenjaPanggil) merakit panggilan utuh dan mengirimnya sebagai BERKAS AUDIO dari alamat https; lonceng
// adalah berkas tv-lonceng.mp3. Diputar lewat <audio>. Catatan LG webOS: audio rakitan di memori (blob) ditolak
// ("galat media 4"), jadi selalu pakai alamat https. Urutan cara: <audio> WAV → <audio> MP3 → Web Audio (cadangan);
// cara yang berhasil diingat. Hanya berbunyi setelah layar disentuh / OK ditekan sekali. ?tes = panel uji suara.
const FN_PANGGIL = "https://us-central1-ai-app-builder-7bf8e.cloudfunctions.net/sawahSenjaPanggil";
const LONCENG = new URL("tv-lonceng.mp3", location.href).href;
const TES = Q.has("tes");
let BUNYI = 0;   // jumlah bunyi yang sedang diputar
let TANPA_JEDA = false;   // hanya untuk tes pembanding
const LOGS = [];
function LOG(m) { LOGS.push(new Date().toLocaleTimeString("id-ID") + "  " + m); if (LOGS.length > 10) LOGS.shift(); if (TES) diag(); if (/ditolak|gagal|media \d|waktu/.test(m)) laporStatus("galat"); }
// Laporan status suara ke server (sawahSenjaDiag) agar masalah di TV bisa dibaca dari jauh. Hanya data teknis +
// catatan LOG (tidak memuat nama tamu). Paling sering 1× per 2 menit.
let tLapor = 0;
function laporStatus(alasan) {
  if (DEMO || Date.now() - tLapor < 120000) return; tLapor = Date.now();
  let m = null; try { m = AUDM; } catch (e) { /* belum siap */ }
  const data = { alasan, ua: navigator.userAgent, suara: S.sound, cara: CARA, log: LOGS.slice(),
    musik: m ? { aktif: mAktif, turun: mTurun, paused: m.paused, t: Math.round(m.currentTime * 10) / 10, vol: m.volume, muted: m.muted, rs: m.readyState, ns: m.networkState, err: m.error ? m.error.code : null, src: (m.currentSrc || m.src || "").split("/").pop() } : null };
  fetch(FN_PANGGIL.replace("sawahSenjaPanggil", "sawahSenjaDiag"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kode: "TVSTATUS", data }) }).catch(() => {});
}
const urlPanggil = (ids, fmt, tes) => `${FN_PANGGIL}?${tes ? "tes=1" : "ids=" + ids.map(encodeURIComponent).join(",")}${fmt === "mp3" ? "&fmt=mp3" : ""}${COL.includes("Uji") ? "&uji=1" : ""}`;
let CARA = null; try { CARA = localStorage.getItem("tv-suara-cara"); } catch (e) { /* abaikan */ }
const ingatCara = (c) => { if (CARA === c) return; CARA = c; try { localStorage.setItem("tv-suara-cara", c); } catch (e) { /* abaikan */ } LOG("cara suara yang berhasil: " + c); };
const mkAud = () => { const a = document.createElement("audio"); a.preload = "auto"; a.setAttribute("playsinline", ""); document.body.appendChild(a); return a; };
const AUD = mkAud(), AUD2 = mkAud();   // AUD: lonceng · AUD2: panggilan (diunduh lebih dulu selagi lonceng berbunyi)
let antri = Promise.resolve();
// putar alamat lewat <audio> → "ok" | "media N" | "ditolak …" | "waktu"
function media(src, label, el = AUD) {
  return new Promise((res) => {
    // LG webOS: video logo (pencegah screen saver) bisa "memegang" jalur suara → jeda selama berbunyi
    const v = $("#jaga"); if (v && !TANPA_JEDA) v.pause(); BUNYI++;
    let done = false; const fin = (r) => { if (done) return; done = true; BUNYI--; if (v) jagaVideo(); LOG(`${label}: ${r === "ok" ? "selesai diputar ✓" : r}`); res(r); };
    el.onended = () => fin("ok"); el.onerror = () => fin("media " + (el.error ? el.error.code : "?"));
    if (el.dataset.src !== src) { el.dataset.src = src; el.src = src; } else { try { el.currentTime = 0; } catch (e) { /* abaikan */ } }   // sudah diunduh lebih dulu → langsung putar
    el.volume = 1; el.muted = false; setTimeout(() => fin("waktu"), 30000);
    try { const pr = el.play(); if (pr && pr.catch) pr.catch((e) => fin("ditolak " + e.name)); } catch (e) { fin("galat " + e.message); }
  });
}
// cadangan: unduh lalu putar lewat Web Audio (video logo dijeda selama berbunyi)
let AC = null;
function acOk() { try { if (!AC) { const K = window.AudioContext || window.webkitAudioContext; AC = new K(); } return true; } catch (e) { return false; } }
async function webaudio(src, label) {
  if (!acOk()) { LOG(label + ": Web Audio tidak ada"); return "tidak"; }
  const v = $("#jaga");
  try {
    if (AC.state === "suspended") await AC.resume();
    const buf = await (await fetch(src)).arrayBuffer();
    const ab = await new Promise((ok, no) => { const pr = AC.decodeAudioData(buf, ok, no); if (pr && pr.catch) pr.catch(no); });
    if (v) v.pause(); BUNYI++;
    await new Promise((ok) => { const n = AC.createBufferSource(); n.buffer = ab; n.connect(AC.destination); n.onended = ok; n.start(); setTimeout(ok, ab.duration * 1000 + 1500); });
    LOG(`${label} (Web Audio): selesai diputar ✓ · AudioContext ${AC.state}`); return "ok";
  } catch (e) { LOG(`${label} (Web Audio): gagal ${e && (e.name || e.message)}`); return "gagal"; }
  finally { BUNYI = Math.max(0, BUNYI - 1); if (v) jagaVideo(); }
}
// putar satu berkas dengan cara yang diingat; bila gagal, coba cara berikutnya
async function putarBerkas(srcWav, srcMp3, label) {
  const cara = [["media-wav", () => media(srcWav, label + " (wav)", AUD2)], ["media-mp3", () => media(srcMp3, label + " (mp3)", AUD2)], ["webaudio", () => webaudio(srcMp3, label)]];
  if (CARA) cara.sort((x, y) => (y[0] === CARA) - (x[0] === CARA));
  for (const [k, f] of cara) { const r = await f(); if (r === "ok") { ingatCara(k); return true; } if (/^ditolak/.test(r)) return false; }
  return false;
}
const putar = (fn) => { antri = antri.then(fn, fn); return antri; };
// lonceng: berkas MP3 di situs; tidak ikut menentukan "cara" (itu khusus panggilan nama)
// Bila TV sudah terbukti hanya bersuara lewat Web Audio (CARA "webaudio"), lonceng ikut lewat Web Audio: di TV LG,
// <audio> bisa melapor "selesai diputar" padahal senyap selama AudioContext memegang jalur suara (2026-12-05).
async function lonceng(label) {
  if (CARA === "webaudio") { if ((await webaudio(LONCENG, label)) === "ok") return; }
  const r = await media(LONCENG, label); if (r !== "ok" && !/^ditolak/.test(r) && CARA !== "webaudio") await webaudio(LONCENG, label);
}
function chime() { if (S.sound) putar(denganMusik(() => lonceng("lonceng"))); }
// dipanggil LANGSUNG dalam sentuhan/OK: <audio>.play() di dalam sentuhan membuka kunci suara untuk seterusnya
function bukaKunci() { antri = media(LONCENG, "lonceng (buka kunci)"); if (acOk() && AC.state === "suspended") AC.resume().catch(() => {}); }
// ---------- musik latar (Gemini: "Amber Light on the Stalks") ----------
// Diputar berulang setelah layar disentuh. Saat ada bunyi (lonceng/panggilan): musik MENGECIL perlahan sampai senyap
// lalu jeda (TV LG tidak andal memutar dua suara sekaligus), bunyi diputar, lalu musik LANJUT dari posisi yang sama
// dan naik perlahan. Video logo tetap dijeda selama musik berbunyi (video "memegang" jalur suara di LG).
// ?musik=0 mematikan musik · ?musik=0.2 mengatur volumenya (bawaan 0.35 dari volume panggilan).
// daftar putar (Gemini): Amber Light on the Stalks · Lanterns in the Sawah · Sunda at Twilight · Late Light on the Rice Field
// · Twilight in West Java (jazz) · Gold on the Water (reggae)
const MUSIK = ["tv-musik-1.mp3", "tv-musik-2.mp3", "tv-musik-3.mp3", "tv-musik-4.mp3", "tv-musik-5.mp3", "tv-musik-6.mp3"];
// Volume musik relatif terhadap suara panggilan (panggilan = 100%). Bawaan 50%; diatur dari tombol −/+ di kepala
// layar (langkah 10%) dan disimpan di TV. ?musik=0.3 memaksa nilai awal (sekali pakai, tidak menimpa simpanan).
const JUDUL = ["Amber Light on the Stalks", "Lanterns in the Sawah", "Sunda at Twilight", "Late Light on the Rice Field", "Twilight in West Java", "Gold on the Water"];
let volM = 0.5; try { const v = localStorage.getItem("tv-musik-vol"); if (v != null && v !== "") volM = Math.max(0, Math.min(1, +v)); } catch (e) { /* abaikan */ }
if (Q.has("musik")) volM = Math.max(0, Math.min(1, +Q.get("musik") || 0));
const MUSIK_MATI = DEMO && !Q.has("musik");
let mUserPause = false, tMulai = 0;
const AUDM = mkAud(); AUDM.preload = "none"; AUDM.loop = MUSIK.length === 1;
let mIdx = Math.floor(Math.random() * MUSIK.length), mAktif = false, mTurun = false, mFade = null;   // mulai dari lagu acak, lalu bergantian
const musikJalan = () => mAktif && !mTurun && !AUDM.paused;
function fadeM(to, ms) {
  return new Promise((res) => { clearInterval(mFade); const from = AUDM.volume, t0 = performance.now();
    mFade = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); try { AUDM.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch (e) { /* abaikan */ } if (k >= 1) { clearInterval(mFade); res(); } }, 50); });
}
function mainkanM() { try { const pr = AUDM.play(); if (pr && pr.catch) pr.catch((e) => { LOG("musik ditolak: " + e.name); mAktif = false; jagaVideo(); }); } catch (e) { /* abaikan */ } }
function mulaiMusik() {
  if (MUSIK_MATI || mAktif) return false; mAktif = true; mUserPause = false; tMulai = Date.now();
  AUDM.src = MUSIK[mIdx]; AUDM.volume = 0.02; mainkanM(); fadeM(volM, 2500); LOG("musik latar diputar: " + MUSIK[mIdx]); uiMusik();
  setTimeout(() => laporStatus("status 20 dtk setelah OK"), 20000);
  return true;
}
AUDM.onended = () => { if (MUSIK.length > 1) { mIdx = (mIdx + 1) % MUSIK.length; AUDM.src = MUSIK[mIdx]; mainkanM(); LOG("musik berikutnya: " + MUSIK[mIdx]); uiMusik(); } };
AUDM.onerror = () => { if (!mAktif) return; LOG("musik gagal: media " + (AUDM.error ? AUDM.error.code : "?")); mAktif = false; jagaVideo(); };
async function musikTurun() { if (!musikJalan()) return; mTurun = true; await fadeM(0, 900); try { AUDM.pause(); } catch (e) { /* abaikan */ } }
async function musikNaik() { if (!mAktif || !mTurun) return; mTurun = false; if (mUserPause) return uiMusik(); AUDM.volume = 0; mainkanM(); await fadeM(volM, 1800); }
// ----- tombol musik di kepala layar -----
function uiMusik() {
  const jalan = mAktif && !mUserPause, pct = Math.round(volM * 100);
  const b = $("#mPlay"); if (!b) return;
  b.textContent = jalan ? "⏸" : "▶"; b.classList.toggle("on", jalan);
  $("#mPct").textContent = pct + "%"; $("#mBar").style.width = pct + "%";
  $("#mJudul").textContent = "🎵 " + (mAktif ? JUDUL[mIdx] || "Musik" : "Musik");
  $("#mctl").classList.toggle("off", !jalan);
}
function aturVol(d) {
  volM = Math.max(0, Math.min(1, Math.round((volM + d) * 10) / 10));
  try { localStorage.setItem("tv-musik-vol", String(volM)); } catch (e) { /* abaikan */ }
  if (musikJalan()) { clearInterval(mFade); try { AUDM.volume = volM; } catch (e) { /* abaikan */ } }
  LOG(`volume musik ${Math.round(volM * 100)}%`); uiMusik();
}
function tombolPlay() {
  if (!mAktif) { mulaiMusik(); return; }                  // belum pernah diputar: mulai (di dalam sentuhan)
  if (Date.now() - tMulai < 900) return;                   // OK yang sama baru saja memulai musik lewat aktifkan()
  if (mUserPause) { mUserPause = false; if (!mTurun) { AUDM.volume = 0; mainkanM(); fadeM(volM, 900); } LOG("musik diputar lagi"); }
  else { mUserPause = true; fadeM(0, 400).then(() => { if (mUserPause) try { AUDM.pause(); } catch (e) { /* abaikan */ } }); LOG("musik dijeda"); }
  uiMusik();
}
// bungkus bunyi apa pun: musik mengecil dulu, lalu kembali naik setelah selesai
const denganMusik = (fn) => async () => { await musikTurun(); try { await fn(); } finally { await musikNaik(); } };
// panggilan: lonceng → panggilan nama; resolve saat selesai
function panggil(grp) {
  if (!S.sound || DEMO) return Promise.resolve();
  const ids = grp.slice(0, 6).map((r) => r.id); LOG(`panggil ${ids.length} pesanan`);
  // mulai unduh berkas panggilan SEKARANG (sekali saja) ke AUD2, selagi lonceng berbunyi di AUD
  const wav = urlPanggil(ids, "wav"), mp3 = urlPanggil(ids, "mp3"), dulu = CARA === "media-mp3" || CARA === "webaudio" ? mp3 : wav;
  if (CARA !== "webaudio") { AUD2.dataset.src = dulu; AUD2.src = dulu; try { AUD2.load(); } catch (e) { /* abaikan */ } }
  return putar(denganMusik(async () => { await lonceng("lonceng"); await putarBerkas(wav, mp3, "panggilan"); }));
}
// Siapkan suara nama SEBELUM pesanan siap: begitu kasir memasukkan pesanan, server membuat & menyimpan klip namanya,
// jadi saat petugas menekan Siap panggilan langsung tersedia. Plus "pancingan" tiap 4 menit agar server tidak tidur.
const disiapkan = new Set(); let tSiapkan = null, antreSiapkan = [];
const fmtSiapkan = () => (CARA === "media-mp3" || CARA === "webaudio" ? "&fmt=mp3" : "");
function siapkanNama(rows) {
  if (!S.sound || DEMO) return;
  for (const r of rows) if (!disiapkan.has(r.id)) { disiapkan.add(r.id); antreSiapkan.push(r.id); }
  if (!antreSiapkan.length || tSiapkan) return;
  tSiapkan = setTimeout(() => { tSiapkan = null; while (antreSiapkan.length) { const ids = antreSiapkan.splice(0, 6);
    fetch(`${FN_PANGGIL}?siapkan=1&ids=${ids.map(encodeURIComponent).join(",")}${fmtSiapkan()}${COL.includes("Uji") ? "&uji=1" : ""}`).catch(() => ids.forEach((id) => disiapkan.delete(id))); } }, 1200);
}
setInterval(() => { if (S.sound && !DEMO) fetch(`${FN_PANGGIL}?siapkan=1${fmtSiapkan()}`).catch(() => {}); }, 4 * 60000);
function sorot(fresh) { S.queue.push(fresh); if (!S.spotOn) nextSpot(); }
// ---------- ?tes: panel uji suara di layar TV ----------
function diag() {
  let d = $("#diag");
  if (!d) {   // kerangka dibuat sekali; selanjutnya hanya teks yang diperbarui (tombol tidak hilang saat ditekan)
    d = document.createElement("div"); d.id = "diag"; $("#stage").appendChild(d);
    d.innerHTML = `<b>Tes suara</b> <span class="dh">pilih tombol dengan panah ◀ ▶, tekan OK, lalu dengarkan</span>
      <div class="db"><button id="tesBtn">1 · Tes suara</button><button id="tesWA">2 · Tes jalur lain</button><button id="tesV">3 · Tes tanpa jeda video</button></div><p id="diagInfo"></p><pre id="diagLog"></pre>`;
    $("#tesBtn").onclick = (e) => { e.stopPropagation(); aktifkan(); TANPA_JEDA = false; tesSuara(); };
    $("#tesWA").onclick = (e) => { e.stopPropagation(); aktifkan(); LOG("tes 2: jalur Web Audio"); putar(async () => { await webaudio(LONCENG, "tes2 lonceng"); await webaudio(urlPanggil([], "mp3", true), "tes2 suara"); }); };
    $("#tesV").onclick = (e) => { e.stopPropagation(); aktifkan(); TANPA_JEDA = true; LOG("tes 3: video logo TIDAK dijeda"); putar(async () => { await lonceng("tes3 lonceng"); await media(urlPanggil([], "mp3", true), "tes3 suara"); TANPA_JEDA = false; }); };
    d.addEventListener("keydown", (e) => { const bs = [...d.querySelectorAll("button")], i = bs.indexOf(document.activeElement); if (i < 0) return;
      if (e.key === "ArrowRight") { bs[(i + 1) % bs.length].focus(); e.preventDefault(); } else if (e.key === "ArrowLeft") { bs[(i + bs.length - 1) % bs.length].focus(); e.preventDefault(); } });
  }
  $("#diagInfo").innerHTML = `Suara aktif: <b>${S.sound ? "ya" : "BELUM — tekan OK dulu"}</b> · cara tersimpan: ${esc(CARA || "belum ada")} · mp3: ${esc(AUD.canPlayType("audio/mpeg") || "tidak")} · wav: ${esc(AUD.canPlayType("audio/wav") || "tidak")}`;
  $("#diagLog").textContent = LOGS.join(String.fromCharCode(10)) || "belum ada kejadian";
}
function tesSuara() {
  CARA = null; try { localStorage.removeItem("tv-suara-cara"); } catch (e) { /* abaikan */ }   // uji ulang semua cara dari awal
  LOG("tes dimulai");
  putar(denganMusik(async () => { await lonceng("tes lonceng"); await putarBerkas(urlPanggil([], "wav", true), urlPanggil([], "mp3", true), "tes suara"); }));
}
function nextSpot() {
  // gabungkan semua yang mengantre jadi satu sorotan (tidak menumpuk puluhan detik), dan lewati yang sudah diambil/dibatalkan
  const ada = new Set(S.siap.map((r) => r.id)), grp = [];
  while (S.queue.length) for (const r of S.queue.shift()) if (ada.has(r.id) && !grp.some((x) => x.id === r.id)) grp.push(r);
  if (!grp.length) { S.spotOn = false; return; }
  S.spotOn = true; const sp = $("#spot"), first = grp[0];
  const cf = Array.from({ length: 46 }, (_, i) => `<i style="--x:${(i * 37) % 100};--c:${["#E8742A", "#3BA55C", "#FFC23F", "#F29A38", "#2F8F46"][i % 5]};--d:${(2.2 + (i % 7) * .25).toFixed(2)}s;--o:${((i % 9) * .12).toFixed(2)}s;--r:${(i % 2 ? 1 : -1) * (240 + i * 13)}deg"></i>`).join("");
  sp.innerHTML = `<div class="spc"><div class="cf" aria-hidden="true">${cf}</div><div class="sfood"><img src="tv-makanan.webp" alt=""><span class="pf l">🎉</span><span class="pf r">🎉</span></div><span class="spk">${(first.panggilKe || 1) > 1 && grp.length === 1 ? `📢 PANGGILAN KE-${first.panggilKe}` : "✓ PESANAN SIAP DIAMBIL"}</span>
    ${grp.length === 1 ? `<h2 class="${ukur(first.nama, 9, 15)}">${esc(first.nama)}</h2>${first.item ? `<p class="spm">${esc(first.item)}</p>` : ""}`
      : `<div class="more">${grp.slice(0, 8).map((r) => `<span>${esc(r.nama)}</span>`).join("")}${grp.length > 8 ? `<span>+${grp.length - 8}</span>` : ""}</div>`}
    <div class="spa">🍽️ Silakan ambil di konter</div></div>`;
  sp.hidden = false; sp.classList.remove("out");
  // sorotan tetap tampil sampai lonceng + panggilan suara selesai (minimal SOROT_MS)
  const minimal = new Promise((r) => setTimeout(r, grp.length === 1 ? SOROT_MS : SOROT_MS + 1500));
  Promise.all([minimal, panggil(grp)]).then(() => { sp.classList.add("out"); setTimeout(() => { sp.hidden = true; sp.innerHTML = ""; render(); nextSpot(); }, 500); });
}

// ---------- TV: suara, layar penuh, layar tetap menyala, kursor tersembunyi ----------
let wl = null; async function wake() { try { if ("wakeLock" in navigator && !wl) { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); } } catch (e) { /* abaikan */ } }
// Cegah screen saver: musik latar yang terus berbunyi membuat TV tetap menyala (+ Wake Lock bila didukung).
// Video logo pencegah screen saver sudah DIHAPUS (pemilik: tidak diperlukan lagi; dulu juga "memegang" jalur suara LG).
// jagaVideo tetap ada sebagai no-op aman karena #jaga tidak ada lagi.
function jagaVideo() { const v = $("#jaga"); if (!v) return; }

document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") jagaVideo(); });
function aktifkan() {
  jagaVideo();
  // musik dimulai LANGSUNG di dalam sentuhan/OK (TV LG menolak memulai media setelah sentuhan berlalu); lonceng
  // pembuka hanya bila musik dimatikan (?musik=0). Elemen lonceng/panggilan tetap bisa diputar sesudahnya.
  if (!S.sound) { S.sound = true; LOG("suara diaktifkan (sentuhan/OK)"); if (!mulaiMusik()) bukaKunci(); siapkanNama((S.semua || []).filter((r) => r.status === "dibuat")); fetch(`${FN_PANGGIL}?siapkan=1${fmtSiapkan()}`).catch(() => {}); }
  $("#tap").classList.add("gone");
  const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
  wake();
}
addEventListener("pointerdown", aktifkan);
// ?otomatis (dibuka dari aplikasi TV LG "Pemanggil Sawah Senja"): aplikasi TV boleh bersuara tanpa sentuhan, jadi
// coba aktifkan sendiri: putar lonceng pembuka dengan volume PENUH (uji tanpa volume bisa lolos padahal suara asli
// dilarang). Berbunyi = tanda suara TV berfungsi; lalu musik dimulai. Bila ditolak, petunjuk "tekan OK" tetap tampil.
if (Q.has("otomatis") && !DEMO) {
  const coba = (n) => { if (S.sound) return;
    AUD.dataset.src = LONCENG; AUD.src = LONCENG; AUD.volume = 1; AUD.muted = false; AUD.onended = AUD.onerror = null;
    let pr; try { pr = AUD.play(); } catch (e) { pr = Promise.reject(e); }
    Promise.resolve(pr).then(() => { LOG("suara otomatis diizinkan (aplikasi TV)");
      let jalan = false; const lanjut = () => { if (jalan) return; jalan = true; aktifkan(); };
      AUD.onended = lanjut; setTimeout(lanjut, 5000); },
      (e) => { LOG("suara otomatis ditolak: " + (e && e.name)); if (n < 2) setTimeout(() => coba(n + 1), 4000); });
  };
  setTimeout(() => coba(0), 1500);
}
{ const g = $("#mctl");
  if (g) {
    $("#mPlay").addEventListener("click", tombolPlay); $("#mMin").addEventListener("click", () => aturVol(-0.1)); $("#mPlus").addEventListener("click", () => aturVol(0.1));
    g.addEventListener("keydown", (e) => { const bs = [...g.querySelectorAll("button")], i = bs.indexOf(document.activeElement); if (i < 0) return;
      if (e.key === "ArrowRight") { bs[(i + 1) % bs.length].focus(); e.preventDefault(); } else if (e.key === "ArrowLeft") { bs[(i + bs.length - 1) % bs.length].focus(); e.preventDefault(); } });
    if (MUSIK_MATI) g.hidden = true;
    uiMusik();
  } } addEventListener("keydown", (e) => { if (["Enter", " ", "OK", "Select"].includes(e.key) || e.keyCode === 13) aktifkan(); });
// petunjuk "ketuk layar" tetap tampil sampai disentuh: tanpa itu TV tidak boleh bersuara (panggilan nama tidak terdengar)
let mt = null; addEventListener("mousemove", () => { document.body.classList.add("mouse"); clearTimeout(mt); mt = setTimeout(() => document.body.classList.remove("mouse"), 3000); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wake(); });
wake();
addEventListener("online", () => { S.online = true; liveChip(); }); addEventListener("offline", () => { S.online = false; liveChip(); });
// muat ulang otomatis pukul 04.00 agar TV selalu memakai versi terbaru
// (hanya bila situs bisa dijangkau — memuat ulang saat internet putus akan meninggalkan layar galat)
setInterval(() => { const h = jamWIB(); if (h >= 4 && h < 4.02 && performance.now() > 120000) fetch(location.href, { method: "HEAD", cache: "no-store" }).then((r) => { if (r.ok) location.reload(); }).catch(() => {}); }, 50000);

liveChip();
if (TES) { diag(); setTimeout(() => { const b = $("#tesBtn"); if (b) b.focus(); }, 500); }
if (DEMO) demo(); else live();
window.__tv = S; window.__tvLog = LOGS;
