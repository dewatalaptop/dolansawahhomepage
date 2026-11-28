// Status Pesanan Sawah Senja — papan untuk pengunjung (hanya membaca).
// Data diisi petugas (dasbor petugas menyusul) di Firestore: sawahSenjaSiap/{id}
//   { nama, item?, status: "dibuat" | "siap" | "diambil", dibuat: Timestamp, siap?: Timestamp }
// ?demo  = contoh data bergerak (tanpa Firestore) · ?layar = mode TV/layar besar (gelap, huruf besar)
import { sawahArt } from "./art.js";

const Q = new URLSearchParams(location.search), DEMO = Q.has("demo"), LAYAR = Q.has("layar");
const COL = "sawahSenjaSiap", HIDE_SIAP_MIN = 45;   // pesanan siap yang tak ditandai "diambil" disembunyikan setelah 45 menit
if (LAYAR) document.documentElement.classList.add("layar");

const S = { list: [], loaded: false, online: navigator.onLine, synced: DEMO, nama: "", sound: false, seen: new Map(), err: "" };
try { S.nama = localStorage.getItem("ssp-nama") || ""; S.sound = localStorage.getItem("ssp-sound") === "1"; } catch (e) { /* tanpa penyimpanan */ }
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const toD = (t) => (t && t.toDate ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : null);
const mnt = (d) => (d ? Math.max(0, Math.floor((Date.now() - d) / 60000)) : 0);
const lalu = (d) => { const m = mnt(d); return m < 1 ? "baru saja" : m < 60 ? `${m} mnt lalu` : `${Math.floor(m / 60)} jam lalu`; };
const jam = () => new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const inisial = (n) => norm(n).split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const HUE = (n) => { let h = 0; for (const c of norm(n)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

// ---------- data ----------
function setList(rows) {
  const now = Date.now();
  S.list = rows.map((r) => ({ ...r, dibuat: toD(r.dibuat), siap: toD(r.siap) }))
    .filter((r) => r.nama && (r.status === "dibuat" || (r.status === "siap" && (!r.siap || now - r.siap < HIDE_SIAP_MIN * 60000))));
  const fresh = [];
  for (const r of S.list) { const o = S.seen.get(r.id); if (S.loaded && r.status === "siap" && o && o !== "siap") fresh.push(r); S.seen.set(r.id, r.status); }
  S.loaded = true; render(fresh);
}
async function live() {
  try {
    const [{ initializeApp }, F] = await Promise.all([import("https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js"), import("https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js")]);
    const app = initializeApp({ apiKey: "AIzaSyCiBe6t2_26DflR3W7TbDf4HwDI5Hh0TI4", authDomain: "ai-app-builder-7bf8e.firebaseapp.com", projectId: "ai-app-builder-7bf8e" }, "papan");
    const db = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
    let unsub = null, day = "";
    const sub = () => {
      const d0 = new Date(); d0.setHours(0, 0, 0, 0); if (d0.toDateString() === day) return; day = d0.toDateString(); if (unsub) unsub();
      unsub = F.onSnapshot(F.query(F.collection(db, COL), F.where("dibuat", ">=", F.Timestamp.fromDate(d0)), F.orderBy("dibuat", "asc"), F.limit(300)), { includeMetadataChanges: true }, (snap) => {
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
  const q = norm(S.nama), match = (r) => q.length >= 2 && norm(r.nama).includes(q);
  app.innerHTML = `
  <header class="hero">${sawahArt("", LAYAR ? "xMidYMid" : "xMidYMax")}<div class="hero-in">
    <div class="bar"><span class="brand"><i>🌾</i>SAWAH SENJA <small>· Dolan Sawah</small></span><span class="sp"></span>${live1()}<span class="clock num" id="clock">${jam()}</span>
      <button class="ib ${S.sound ? "on" : ""}" data-act="sound" aria-label="${S.sound ? "Matikan" : "Nyalakan"} bunyi saat pesanan siap" title="Bunyi saat pesanan siap">${S.sound ? "🔔" : "🔕"}</button>
      <button class="ib" data-act="full" aria-label="Layar penuh" title="Layar penuh">⛶</button></div>
    <h1>Pesananmu sudah siap?</h1>
    <p class="lead">Ketik namamu, atau cari di daftar di bawah. Saat namamu muncul di <b>Siap Diambil</b>, silakan ambil di konter.</p>
    <div class="find"><span class="fi" aria-hidden="true">🔎</span><input id="cari" type="search" inputmode="text" autocomplete="off" maxlength="30" placeholder="Ketik namamu, mis. Budi" value="${esc(S.nama)}" aria-label="Nama pemesan">${S.nama ? `<button class="x" data-act="clear" aria-label="Hapus nama">✕</button>` : ""}</div>
    ${mine(q, siap, dibuat)}
  </div></header>
  <main class="wrap">
    ${S.err ? `<div class="err">${esc(S.err)}</div>` : ""}
    <div class="cols">
      <section class="col siap"><h2><span class="dot"></span>Siap Diambil <b class="num">${siap.length}</b></h2>
        ${siap.length ? `<div class="cards">${siap.map((r) => card(r, match(r), fresh.some((f) => f.id === r.id))).join("")}</div>` : empty("siap", dibuat.length)}</section>
      <section class="col buat"><h2><span class="dot"></span>Sedang Dibuat <b class="num">${dibuat.length}</b></h2>
        ${dibuat.length ? `<div class="cards">${dibuat.map((r, i) => card(r, match(r), false, i + 1)).join("")}</div>` : empty("buat")}</section>
    </div>
    <p class="foot">Daftar ini diperbarui langsung oleh dapur Sawah Senja. Nama yang sudah diambil akan hilang dari daftar.</p>
  </main>`;
  if (keep) { const n = $("#cari"); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ } }
  if (fresh.length) celebrate(fresh, q);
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
function mine(q, siap, dibuat) {
  if (q.length < 2) return "";
  const hs = siap.filter((r) => norm(r.nama).includes(q)), hb = dibuat.filter((r) => norm(r.nama).includes(q));
  if (hs.length) return `<div class="me ok" role="status"><span class="mi">🎉</span><div><b>${esc(hs[0].nama)}, pesananmu SIAP!</b><span>Silakan ambil di konter Sawah Senja.${hs.length > 1 ? ` (${hs.length} nama cocok)` : ""}</span></div></div>`;
  if (hb.length) { const pos = dibuat.indexOf(hb[0]) + 1; return `<div class="me wip" role="status"><span class="mi">👩‍🍳</span><div><b>${esc(hb[0].nama)}, pesananmu sedang dibuat</b><span>Antrian ke-${pos} · dipesan ${lalu(hb[0].dibuat)}. Halaman ini akan memberi tahu saat siap.</span></div></div>`; }
  return `<div class="me no" role="status"><span class="mi">🤔</span><div><b>Nama “${esc(S.nama.trim())}” belum ada di daftar</b><span>Coba ejaan lain, atau tanyakan ke kasir nama yang dipakai untuk pesananmu.</span></div></div>`;
}
function celebrate(fresh, q) {
  const own = q.length >= 2 ? fresh.find((r) => norm(r.nama).includes(q)) : null;
  if (S.sound || own) chime(own ? 2 : 1);
  if (!own) return;
  if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
  const p = $("#pop"); p.innerHTML = `<div class="popc"><div class="confetti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}</div><div class="big">🎉</div><h2>${esc(own.nama)}, pesananmu siap!</h2><p>Silakan ambil di konter Sawah Senja.</p><button data-close>Oke, saya ambil</button></div>`; p.hidden = false;
  p.onclick = (e) => { if (e.target === p || e.target.closest("[data-close]")) { p.hidden = true; p.innerHTML = ""; } };
}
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
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
  if (a === "clear") { S.nama = ""; try { localStorage.removeItem("ssp-nama"); } catch (er) { /* abaikan */ } render(); $("#cari").focus(); }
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
