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
  fresh.forEach((r) => ambilSuara(r.id));   // mulai unduh suara sekarang juga, sambil sorotan tampil
  S.queue.push(fresh); if (!S.spotOn) nextSpot();
}

// ---------- suara panggilan (Cloud TTS di server: sawahSenjaSuara) ----------
// [Pesanan atas nama][Andi][sudah bisa diambil di counter pengambilan.] → [Kami ulangi.] → kalimat yang sama.
// Potongan tetap & klip nama dibuat terpisah (hemat kuota), hening di tepinya dipangkas agar sambungannya mulus.
// Hanya berbunyi setelah layar TV disentuh / OK ditekan sekali (aturan browser). Bila server gagal / kuota gratis
// bulan ini habis, TV tetap menyorot + membunyikan lonceng.
const FN_SUARA = "https://us-central1-ai-app-builder-7bf8e.cloudfunctions.net/sawahSenjaSuara";
const suaraCache = new Map();   // id pesanan → Promise<{ klip, awal, akhir, ulang }> (ArrayBuffer | null)
const b64buf = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
function ambilSuara(id) {
  if (DEMO || !S.sound) return null; if (suaraCache.has(id)) return suaraCache.get(id);
  const pr = fetch(FN_SUARA, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: { ids: [id], uji: COL.includes("Uji") } }) })
    .then((r) => r.json()).then((j) => { const x = j.result || {}, k = x.klip && x.klip[0], f = (b) => (b ? b64buf(b) : null); return { klip: f(k && k.b64), awal: f(x.awal), akhir: f(x.akhir), ulang: f(x.ulang) }; })
    .catch(() => ({ klip: null }));
  suaraCache.set(id, pr); setTimeout(() => suaraCache.delete(id), 30 * 60000); return pr;
}
const dekode = (buf) => new Promise((res) => { if (!buf) return res(null); try { AC.decodeAudioData(buf.slice(0), (b) => res(pangkas(b)), () => res(null)); } catch (e) { res(null); } });
// buang hening di awal/akhir klip (ambang 1,5% puncak, sisa 25 ms) supaya potongan tersambung seperti satu kalimat
function pangkas(b) {
  const x = b.getChannelData(0); let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
  const th = pk * 0.015, pad = Math.round(0.025 * b.sampleRate); let a = 0, z = x.length - 1; while (a < z && Math.abs(x[a]) < th) a++; while (z > a && Math.abs(x[z]) < th) z--;
  a = Math.max(0, a - pad); z = Math.min(x.length, z + pad); const n = Math.max(1, z - a), o = AC.createBuffer(b.numberOfChannels, n, b.sampleRate);
  for (let c = 0; c < b.numberOfChannels; c++) o.getChannelData(c).set(b.getChannelData(c).subarray(a, a + n)); return o;
}
// putar urutan klip mulai detik ke-`mulai`; resolve saat selesai (maks 40 dtk)
async function panggil(grp, mulai) {
  if (!S.sound || DEMO) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === "suspended") await AC.resume();
    const data = await Promise.race([Promise.all(grp.slice(0, 6).map((r) => ambilSuara(r.id))), new Promise((r) => setTimeout(() => r(null), 12000))]); if (!data) return;
    const nama = (await Promise.all(data.map((d) => (d && d.klip ? dekode(d.klip) : null)))).filter(Boolean); if (!nama.length) return;
    const tetap = data.find((d) => d && d.awal && d.akhir) || {};
    const [awal, akhir, ulang] = await Promise.all([dekode(tetap.awal), dekode(tetap.akhir), dekode(tetap.ulang)]);
    if (!awal || !akhir) return;
    // [klip, jeda sesudahnya (dtk)]
    const kalimat = nama.flatMap((n) => [[awal, 0.06], [n, 0.08], [akhir, 0.5]]);
    const urut = [...kalimat, ...(ulang ? [[ulang, 0.35]] : [[null, 0.3]]), ...kalimat];
    let t = Math.max(AC.currentTime + 0.05, mulai);
    for (const [b, jeda] of urut) { if (b) { const src = AC.createBufferSource(); src.buffer = b; src.connect(AC.destination); src.start(t); t += b.duration; } t += jeda; }
    await new Promise((r) => setTimeout(r, Math.min(40000, (t - AC.currentTime) * 1000)));
  } catch (e) { console.warn("suara", e); }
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
  // sorotan tetap tampil sampai panggilan suara selesai (minimal SOROT_MS)
  const minimal = new Promise((r) => setTimeout(r, grp.length === 1 ? SOROT_MS : SOROT_MS + 1500));
  Promise.all([minimal, panggil(grp, AC ? AC.currentTime + 1.5 : 0)]).then(() => { sp.classList.add("out"); setTimeout(() => { sp.hidden = true; sp.innerHTML = ""; render(); nextSpot(); }, 500); });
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
// Cegah screen saver / layar mati: (1) Wake Lock bila didukung, (2) video bisu berulang di logo — smart TV seperti
// LG webOS menganggap ada video diputar sehingga screen saver tidak muncul. Dijaga tetap berputar setiap 20 detik.
function jagaVideo() { const v = $("#jaga"); if (!v) return; v.muted = true; v.loop = true; if (v.paused || v.ended) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } }
jagaVideo(); setInterval(jagaVideo, 20000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") jagaVideo(); });
function aktifkan() {
  jagaVideo();
  if (!S.sound) { S.sound = true; chime(1); }
  $("#tap").classList.add("gone");
  const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
  wake();
}
addEventListener("pointerdown", aktifkan); addEventListener("keydown", (e) => { if (["Enter", " ", "OK", "Select"].includes(e.key) || e.keyCode === 13) aktifkan(); });
// petunjuk "ketuk layar" tetap tampil sampai disentuh: tanpa itu TV tidak boleh bersuara (panggilan nama tidak terdengar)
let mt = null; addEventListener("mousemove", () => { document.body.classList.add("mouse"); clearTimeout(mt); mt = setTimeout(() => document.body.classList.remove("mouse"), 3000); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wake(); });
wake();
addEventListener("online", () => { S.online = true; liveChip(); }); addEventListener("offline", () => { S.online = false; liveChip(); });
// muat ulang otomatis pukul 04.00 agar TV selalu memakai versi terbaru
setInterval(() => { const h = jamWIB(); if (h >= 4 && h < 4.02 && performance.now() > 120000) location.reload(); }, 50000);

liveChip();
if (DEMO) demo(); else live();
window.__tv = S;
