// Status Pesanan Sawah Senja — papan untuk pengunjung (hanya membaca).
// Data diisi petugas (dasbor petugas menyusul) di Firestore: sawahSenjaSiap/{id}
//   { nama, item?, status: "dibuat" | "siap" | "diambil", dibuat: Timestamp, siap?: Timestamp }
// ?demo  = contoh data bergerak (tanpa Firestore) · ?layar = mode TV/layar besar (gelap, huruf besar)
import { sawahArt } from "./art.js";
import { norm, kandidat } from "./cocok.js";
import { sinkron, awalHari, menit, jamDari as jamWib, jamKini } from "./waktu.js";

const Q = new URLSearchParams(location.search), DEMO = Q.has("demo"), LAYAR = Q.has("layar");
const COL = "sawahSenjaSiap";   // halaman ini HANYA MEMBACA. Status (siap / diambil) hanya diubah petugas lewat petugas.html
if (LAYAR) document.documentElement.classList.add("layar");

// pilih: id pesanan yang DIPILIH pelanggan sendiri (dicocokkan lewat menu). Hanya pesanan inilah yang memicu
// pemberitahuan "pesananmu siap", sehingga nama kembar / mirip tidak salah memberi tahu. Berlaku untuk hari ini saja.
const S = { seenK: new Map(), list: [], all: new Map(), loaded: false, online: navigator.onLine, synced: DEMO, nama: "", pilih: [], semua: false, tambah: false, sound: false, seen: new Map(), err: "" };
const hariIni = () => new Date().toDateString();
try {
  S.nama = localStorage.getItem("ssp-nama") || ""; S.sound = localStorage.getItem("ssp-sound") === "1";
  const pp = JSON.parse(localStorage.getItem("ssp-pilih") || "null"); if (pp && pp.d === hariIni() && Array.isArray(pp.ids)) S.pilih = pp.ids.slice(0, 5);
} catch (e) { /* tanpa penyimpanan */ }
const simpanPilih = () => { try { localStorage.setItem("ssp-pilih", JSON.stringify({ d: hariIni(), ids: S.pilih })); } catch (e) { /* abaikan */ } };
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toD = (t) => (t && t.toDate ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : null);
const mnt = menit;   // jam server (waktu.js): perangkat layar/TV bisa salah jam
const lalu = (d) => { const m = mnt(d); return m < 1 ? "baru saja" : m < 60 ? `${m} mnt lalu` : `${Math.floor(m / 60)} jam lalu`; };
const jam = jamKini;
const jamDari = jamWib;
const inisial = (n) => norm(n).split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const HUE = (n) => { let h = 0; for (const c of norm(n)) h = (h * 31 + c.charCodeAt(0)) % 360; return [140, 24, 105, 34, 155, 16][h % 6]; };   // hanya hijau & oranye (tema TV)

// ---------- data ----------
function setList(rows) {
  S.all = new Map(rows.map((r) => [r.id, { ...r, dibuat: toD(r.dibuat), siap: toD(r.siap) }]));
  S.list = rows.map((r) => ({ ...r, dibuat: toD(r.dibuat), siap: toD(r.siap) }))
    .filter((r) => r.nama && (r.status === "dibuat" || r.status === "siap"));   // nama hilang hanya saat petugas menandai "diambil"
  const fresh = [];
  for (const r of S.list) { const o = S.seen.get(r.id), kp = S.seenK.get(r.id), ke = r.panggilKe || 1;
    if (S.loaded && r.status === "siap" && ((o && o !== "siap") || (o === "siap" && kp && ke > kp))) fresh.push(o === "siap" ? { ...r, ulang: true } : r);   // "Panggil lagi" dari petugas
    S.seen.set(r.id, r.status); S.seenK.set(r.id, ke); }
  S.loaded = true; render(fresh);
}
async function live() {
  try {
    const [{ initializeApp }, F] = await Promise.all([import("https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js"), import("https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js")]);
    const app = initializeApp({ apiKey: "AIzaSyCiBe6t2_26DflR3W7TbDf4HwDI5Hh0TI4", authDomain: "ai-app-builder-7bf8e.firebaseapp.com", projectId: "ai-app-builder-7bf8e" }, "papan");
    const db = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
    await sinkron(); let unsub = null, day = 0;
    const sub = () => {
      const d0 = awalHari(); if (+d0 === day) return; day = +d0; if (unsub) unsub();
      // terbaru dulu: di hari sangat ramai yang terpotong batas adalah pesanan lama, bukan yang baru masuk
      unsub = F.onSnapshot(F.query(F.collection(db, COL), F.where("dibuat", ">=", F.Timestamp.fromDate(d0)), F.orderBy("dibuat", "desc"), F.limit(500)), { includeMetadataChanges: true }, (snap) => {
        S.synced = !snap.metadata.fromCache; S.err = ""; setList(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
      }, (e) => { console.error(e); S.err = "Gagal memuat data. Coba muat ulang halaman."; S.loaded = true; render(); });
    };
    sub(); setInterval(sub, 60000);
  } catch (e) { console.error(e); S.err = "Tidak bisa tersambung. Periksa internet lalu muat ulang."; S.loaded = true; render(); }
}
function demo() {   // contoh data: satu pesanan berubah tiap beberapa detik agar animasinya terlihat
  const N = ["Budi", "Sari Ayu", "Rina", "Pak Joko", "Dimas", "Nadia", "Keluarga Hartono", "Wulan", "Agus", "Meja 7 · Fajar", "Citra", "Bayu"];
  const M = ["2 Sate Taichan, 1 Es Teh", "Nasi Bakar Ayam", "Mix Platter, 2 Jeruk Hangat", "Sate Maranggi Tanpa Lontong", "Gorengan Saus Kacang", "Nasi Goreng Bakar Ati, Kopi", ""];
  const now = Date.now(); let rows = N.map((nama, i) => ({ id: "d" + i, nama, item: M[i % M.length], status: i < 4 ? "siap" : "dibuat", dibuat: new Date(now - (26 - i * 2) * 60000), siap: i < 4 ? new Date(now - (4 - i) * 3 * 60000) : null }));
  setList(rows); let k = 4;
  setInterval(() => { rows = rows.map((r) => ({ ...r })); const r = rows[k % rows.length]; if (r.status === "dibuat") { r.status = "siap"; r.siap = new Date(); } else { r.status = "dibuat"; r.siap = null; r.dibuat = new Date(); } k++; setList(rows); }, 6000);
}

// ---------- tampilan ----------
const app = $("#app");
const live1 = () => { const on = S.online && S.synced; return `<span class="live ${on ? "" : "off"}"><i></i>${DEMO ? "Contoh" : on ? "Langsung" : S.online ? "Menyambung…" : "Offline"}</span>`; };
function render(fresh = []) {
  if (!S.loaded) return;
  const a = document.activeElement, keep = a && a.id === "cari", pos = keep ? a.selectionStart : 0;
  const siap = S.list.filter((r) => r.status === "siap").sort((x, y) => (y.siap || 0) - (x.siap || 0));
  const dibuat = S.list.filter((r) => r.status === "dibuat").sort((x, y) => (x.dibuat || 0) - (y.dibuat || 0));
  const cands = kandidat(S.nama, [...siap, ...dibuat]), mineId = (r) => S.pilih.includes(r.id);
  const tutup = !LAYAR && !S.pilih.length && !S.semua;   // di HP: daftar lengkap dilipat sampai pelanggan memilih pesanannya
  app.innerHTML = `
  <header class="hero">${sawahArt("", LAYAR ? "xMidYMid" : "xMidYMax")}<div class="hero-in">
    <div class="bar"><span class="brand"><i>🌾</i>SAWAH SENJA <small>· Dolan Sawah</small></span><span class="sp"></span>${live1()}<span class="clock num" id="clock">${jam()}</span>
      <button class="ib ${S.sound ? "on" : ""}" data-act="sound" aria-label="${S.sound ? "Matikan" : "Nyalakan"} bunyi saat pesanan siap" title="Bunyi saat pesanan siap">${S.sound ? "🔔" : "🔕"}</button>
      <button class="ib" data-act="full" aria-label="Layar penuh" title="Layar penuh">⛶</button></div>
    <h1>Pesananmu sudah siap?</h1>
    <p class="lead">${LAYAR ? `Saat namamu muncul di <b>Siap Diambil</b>, silakan ambil di konter.` : `Ketik nama yang kamu sebutkan ke kasir, lalu pilih pesananmu dari <b>menu yang kamu pesan</b>. Kami beri tahu saat siap.`}</p>
    <div class="find"><span class="fi" aria-hidden="true">🔎</span><input id="cari" type="search" inputmode="text" autocomplete="off" maxlength="30" placeholder="Ketik namamu di sini" value="${esc(S.nama)}" aria-label="Nama pemesan">${S.nama ? `<button class="x" data-act="clear" aria-label="Hapus nama">✕</button>` : ""}</div>
    ${panel(cands, dibuat)}
  </div></header>
  <main class="wrap">
    ${S.err ? `<div class="err">${esc(S.err)}</div>` : ""}
    ${tutup ? `<div class="lipat"><p>Daftar lengkap berisi <b>${siap.length + dibuat.length} pesanan</b> hari ini. Ketik namamu di atas agar pesananmu ditandai dan kamu diberi tahu saat siap.</p><button class="btn-l" data-act="semua">Lihat semua pesanan</button></div>` : `<div class="cols">
      <section class="col siap"><h2><span class="dot"></span>Siap Diambil <b class="num">${siap.length}</b></h2>
        ${siap.length ? `<div class="cards">${siap.map((r) => card(r, mineId(r), fresh.some((f) => f.id === r.id))).join("")}</div>` : empty("siap", dibuat.length)}</section>
      <section class="col buat"><h2><span class="dot"></span>Sedang Dibuat <b class="num">${dibuat.length}</b></h2>
        ${dibuat.length ? `<div class="cards">${dibuat.map((r, i) => card(r, mineId(r), false, i + 1)).join("")}</div>` : empty("buat")}</section>
    </div>`}
    <p class="foot">Halaman ini hanya untuk melihat status. Status diubah oleh petugas Sawah Senja: petugas menandai <b>Siap</b> saat makanan selesai, dan nama hilang dari daftar setelah petugas menyerahkan pesananmu.</p>
  </main>`;
  if (keep) { const n = $("#cari"); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ } }
  if (fresh.length) celebrate(fresh, cands);
}
function card(r, hit, isNew, no) {
  const s = r.status === "siap", h = HUE(r.nama);
  return `<article class="card ${s ? "s" : "b"} ${hit ? "hit" : ""} ${isNew ? "new" : ""}" data-id="${esc(r.id)}">
    <span class="av" style="--h:${h}">${esc(inisial(r.nama))}</span>
    <div class="ct"><h3>${esc(r.nama)}</h3>${r.item ? `<p>${esc(r.item)}</p>` : ""}</div>
    <div class="st">${s ? `<span class="tag ok">✓ Siap</span><small>${lalu(r.siap)}</small>` : `<span class="tag wip"><span class="steam" aria-hidden="true"><i></i><i></i><i></i></span>Dimasak</span><small>${no ? `antrian ${no} · ` : ""}${mnt(r.dibuat) < 1 ? "baru masuk" : mnt(r.dibuat) + " mnt"}</small>`}</div>
    ${hit ? `<span class="you">Kamu</span>` : ""}
  </article>`;
}
function empty(k, nBuat) {
  return k === "siap" ? `<div class="empty"><div class="eic">🍢</div><b>Belum ada pesanan yang siap</b><span>${nBuat ? "Dapur sedang memasak. Namamu akan pindah ke sini saat siap." : "Pesanan yang sudah selesai dibuat akan muncul di sini."}</span></div>`
    : `<div class="empty"><div class="eic">🔥</div><b>Tidak ada antrian masak</b><span>Semua pesanan sudah selesai dibuat.</span></div>`;
}
// Panel di bawah kotak nama: (1) pesanan yang sudah dipilih, (2) kandidat untuk dipilih lewat menu, (3) tidak ditemukan.
function panel(cands, dibuat) {
  const q = S.nama.trim(), antri = (r) => dibuat.indexOf(r) + 1;
  if (S.pilih.length) {
    const rows = S.pilih.map((id) => ({ id, r: S.list.find((x) => x.id === id) || S.all.get(id) }));
    const lain = cands.filter((c) => c.t === 3 && !S.pilih.includes(c.r.id));
    return `<div class="mine">${rows.map(({ id, r }) => {
      const un = `<button class="un" data-unpick="${esc(id)}">Bukan pesananku</button>`;
      if (!r) return `<div class="me no" role="status"><span class="mi">❓</span><div><b>Pesanan yang kamu pilih tidak ada lagi di daftar</b><span>Mungkin dibatalkan atau diubah kasir. Ketik ulang namamu atau tanyakan ke kasir.</span>${un}</div></div>`;
      const menu = r.item ? `<span class="mm">${esc(r.item)}</span>` : "";
      if (r.status === "diambil") return `<div class="me done" role="status"><span class="mi">🛍️</span><div><b>${esc(r.nama)}, pesananmu sudah diambil</b>${menu}<span>Selamat menikmati!</span>${un}</div></div>`;
      if (r.status === "siap") return `<div class="me ok" role="status"><span class="mi">🎉</span><div><b>${esc(r.nama)}, pesananmu SIAP!</b>${menu}<span>Silakan ambil di konter Sawah Senja. Petugas akan menandai pesananmu setelah diserahkan.</span>${un}</div></div>`;
      const n = antri(r); return `<div class="me wip" role="status"><span class="mi">👩‍🍳</span><div><b>${esc(r.nama)}, pesananmu sedang dibuat</b>${menu}<span>${n ? `Antrian ke-${n} · ` : ""}dipesan ${jamDari(r.dibuat)}. Halaman ini akan memberi tahu saat siap.</span>${un}</div></div>`;
    }).join("")}
    ${lain.length ? (S.tambah ? pilihan(lain, "Pilih pesananmu yang lain", "Ini juga pesananku") : `<button class="more" data-act="tambah">Pesan lebih dari sekali? Pilih pesanan lain atas nama ini (${lain.length})</button>`) : ""}</div>`;
  }
  if (norm(q).replace(/ /g, "").length < 2) return `<div class="me hint"><span class="mi">👆</span><div><b>Ketik namamu dulu</b><span>Gunakan nama yang kamu sebutkan saat memesan di kasir. Satu kata saja cukup, misalnya nama panggilan.</span></div></div>`;
  if (!cands.length) return `<div class="me no" role="status"><span class="mi">🤔</span><div><b>Belum ada pesanan atas nama “${esc(q)}”</b><span>Coba nama panggilan atau ejaan lain. Kalau baru saja memesan, tunggu sebentar. Masih tidak ada? Tanyakan ke kasir nama yang dipakai untuk pesananmu.</span></div></div>`;
  return pilihan(cands, cands.length > 1 ? `Ada ${cands.length} pesanan dengan nama mirip. Mana pesananmu?` : "Benar ini pesananmu?", "Ini pesananku");
}
function pilihan(cands, judul, tombol) {
  const T = ["", "nama mirip", "nama mirip", ""];
  return `<div class="pick" role="group" aria-label="${esc(judul)}"><b class="ph">${esc(judul)}</b><span class="ps">Cocokkan dengan <b>menu yang kamu pesan</b> dan jamnya.</span>
    ${cands.slice(0, 6).map(({ r, t }) => `<div class="pc"><div class="pct"><span class="pn">${esc(r.nama)}${T[t] ? ` <em>${T[t]}</em>` : ""}</span><span class="pm">${r.item ? esc(r.item) : "<i>tanpa catatan menu</i>"}</span><small>dipesan ${jamDari(r.dibuat)} · ${r.status === "siap" ? "✓ siap" : "sedang dibuat"}</small></div><button data-pick="${esc(r.id)}">${tombol}</button></div>`).join("")}
    ${cands.length > 6 ? `<span class="ps">Ada ${cands.length - 6} lagi. Ketik nama lebih lengkap agar daftar lebih pendek.</span>` : ""}
    <span class="ps">Tidak ada menu yang cocok? Tanyakan ke kasir nama yang dipakai untuk pesananmu.</span></div>`;
}
function celebrate(fresh, cands) {
  const own = fresh.find((r) => S.pilih.includes(r.id));
  if (own) {
    chime(2); if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    return showPop(`<div class="confetti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}</div><div class="big">${own.ulang ? "📢" : "🎉"}</div><h2>${esc(own.nama)}, ${own.ulang ? "pesananmu sudah menunggu!" : "pesananmu siap!"}</h2>${own.item ? `<p class="pm2">${esc(own.item)}</p>` : ""}<p>Silakan ambil di konter Sawah Senja. Petugas akan menandai pesananmu setelah diserahkan.</p><button data-close>Oke, mengerti</button>`);
  }
  // belum memilih, tapi ada pesanan bernama sama yang baru siap: tanyakan dulu (bisa jadi milik orang lain)
  const maybe = !S.pilih.length ? fresh.find((r) => cands.some((c) => c.t === 3 && c.r.id === r.id)) : null;
  if (maybe) { chime(1); return showPop(`<div class="big">🔔</div><h2 class="q">Pesanan atas nama ${esc(maybe.nama)} sudah siap</h2>${maybe.item ? `<p class="pm2">${esc(maybe.item)}</p>` : ""}<p>Apakah ini pesananmu? Cocokkan dengan menu yang kamu pesan.</p><div class="pb"><button class="alt" data-close>Bukan</button><button data-pick="${esc(maybe.id)}" data-close>Ya, ini pesananku</button></div>`); }
  if (S.sound) chime(1);
}
function showPop(html) {
  const p = $("#pop"); p.innerHTML = `<div class="popc">${html}</div>`; p.hidden = false;
  p.onclick = (e) => { const pk = e.target.closest("[data-pick]"); if (pk) pick(pk.dataset.pick); if (e.target === p || e.target.closest("[data-close]")) { p.hidden = true; p.innerHTML = ""; } };
}
function pick(id) { if (!S.pilih.includes(id)) S.pilih.push(id); S.tambah = false; simpanPilih(); render(); }

let AC = null;
function chime(n) {
  try { AC = AC || new AudioContext(); if (AC.state === "suspended") AC.resume(); const t = AC.currentTime;
    for (let k = 0; k < n; k++) [784, 988, 1319].forEach((hz, i) => { const o = AC.createOscillator(), g = AC.createGain(), s = t + k * 0.6 + i * 0.13; o.type = "sine"; o.frequency.value = hz; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.2, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.45); o.connect(g).connect(AC.destination); o.start(s); o.stop(s + 0.5); });
  } catch (e) { /* abaikan */ }
}

// ---------- peristiwa ----------
let it = null;
app.addEventListener("input", (e) => { if (e.target.id !== "cari") return; S.nama = e.target.value; try { localStorage.setItem("ssp-nama", S.nama); } catch (er) { /* abaikan */ } clearTimeout(it); it = setTimeout(() => { render(); const h = $(".card.hit"); if (h && innerWidth < 900) h.scrollIntoView({ block: "center", behavior: "smooth" }); }, 250); });
app.addEventListener("keydown", (e) => { if (e.target.id === "cari" && e.key === "Enter") e.target.blur(); });
app.addEventListener("click", (e) => {
  const pk = e.target.closest("[data-pick]"); if (pk) { pick(pk.dataset.pick); return; }
  const up = e.target.closest("[data-unpick]"); if (up) { S.pilih = S.pilih.filter((x) => x !== up.dataset.unpick); simpanPilih(); render(); return; }
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
  if (a === "clear") { S.nama = ""; S.pilih = []; simpanPilih(); try { localStorage.removeItem("ssp-nama"); } catch (er) { /* abaikan */ } render(); $("#cari").focus(); }
  else if (a === "semua") { S.semua = true; render(); }
  else if (a === "tambah") { S.tambah = true; render(); }
  else if (a === "sound") { S.sound = !S.sound; try { localStorage.setItem("ssp-sound", S.sound ? "1" : "0"); } catch (er) { /* abaikan */ } if (S.sound) chime(1); render(); }
  else if (a === "full") { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); wake(); }
});
addEventListener("online", () => { S.online = true; render(); }); addEventListener("offline", () => { S.online = false; render(); });
setInterval(() => { const c = $("#clock"); if (c) c.textContent = jam(); }, 10000);
setInterval(() => { if (S.loaded && document.activeElement?.id !== "cari") setList(S.list); }, 30000);   // perbarui "x mnt" & sembunyikan yang kedaluwarsa
let wl = null; async function wake() { try { if ("wakeLock" in navigator && !wl) { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); } } catch (e) { /* abaikan */ } }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && (LAYAR || document.fullscreenElement)) wake(); });
if (LAYAR) wake();

DEMO ? demo() : live();
window.__papan = S;
