// Dasbor Petugas — Status Pesanan Sawah Senja.
// Membaca sawahSenjaSiap secara langsung (Firestore), menulis HANYA lewat Cloud Function yang memeriksa PIN
// di server pada setiap aksi (aturan Firestore menolak tulis langsung). PIN bawaan: 1234.
import { sawahArt } from "./art.js";
import { sinkron, awalHari, menit, jamDari as jamWib } from "./waktu.js";

const FN = "https://us-central1-ai-app-builder-7bf8e.cloudfunctions.net/";
const COL = "sawahSenjaSiap", KEY = "ssp-pin-petugas";
const S = { pin: "", list: [], loaded: false, synced: false, online: navigator.onLine, tab: "dibuat", busy: new Set(), pinIn: "", pinErr: "", masuk: false, form: { nama: "", item: "", siap: false }, adding: false, manual: false };
try { S.pin = localStorage.getItem(KEY) || ""; } catch (e) { /* tanpa penyimpanan */ }
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toD = (t) => (t && t.toDate ? t.toDate() : null);
const mnt = menit;
const lama = (d) => { const m = mnt(d); return m < 1 ? "baru saja" : m < 60 ? `${m} mnt` : `${Math.floor(m / 60)} j ${m % 60} m`; };
const jamDari = (d) => (d ? jamWib(d) : "–");
const app = $("#app");

// ---------- server ----------
async function call(fn, data) {
  let r; try { r = await fetch(FN + fn, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data }) }); }
  catch (e) { throw Object.assign(new Error(navigator.onLine ? "Server tidak terjangkau. Coba lagi." : "Tidak ada internet."), { code: "net" }); }
  const j = await r.json().catch(() => ({})); if (j.error) throw Object.assign(new Error(j.error.message || "Gagal"), { code: j.error.status });
  // server sibuk / gangguan (503, 429, halaman galat bukan JSON): jangan dianggap berhasil
  if (!r.ok || !("result" in j)) throw Object.assign(new Error(r.status === 429 ? "Server sedang sibuk. Coba lagi sebentar." : `Server sedang gangguan (${r.status}). Coba lagi.`), { code: "net" });
  return j.result;
}
async function aksi(data, okMsg, undo) {
  try { await call("sawahSenjaSiapTulis", { pin: S.pin, ...data }); if (okMsg) toast(okMsg, "ok", undo ? "Batalkan" : "", undo); return true; }
  catch (e) {
    if (e.code === "PERMISSION_DENIED" && /PIN salah/.test(e.message)) { keluar("PIN sudah diganti. Masukkan PIN yang baru."); return false; }
    toast(e.message, "bad"); return false;
  }
}

// ---------- data langsung ----------
let dbReady = null;
function live() {
  if (dbReady) return; dbReady = (async () => {
    const [{ initializeApp }, F] = await Promise.all([import("https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js"), import("https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js")]);
    const db = F.initializeFirestore(initializeApp({ apiKey: "AIzaSyCiBe6t2_26DflR3W7TbDf4HwDI5Hh0TI4", authDomain: "ai-app-builder-7bf8e.firebaseapp.com", projectId: "ai-app-builder-7bf8e" }, "petugas"), { experimentalAutoDetectLongPolling: true });
    await sinkron(); let unsub = null, day = 0;
    const sub = () => { const d0 = awalHari(); if (+d0 === day) return; day = +d0; if (unsub) unsub();
      // terbaru dulu (hari sangat ramai: yang terpotong batas adalah pesanan lama), lalu urutkan lagi lama → baru untuk antrean
      unsub = F.onSnapshot(F.query(F.collection(db, COL), F.where("dibuat", ">=", F.Timestamp.fromDate(d0)), F.orderBy("dibuat", "desc"), F.limit(500)), { includeMetadataChanges: true }, (snap) => {
        S.synced = !snap.metadata.fromCache; S.list = snap.docs.map((d) => { const x = d.data({ serverTimestamps: "estimate" }); return { id: d.id, ...x, dibuat: toD(x.dibuat), siap: toD(x.siap), diubah: toD(x.diubah) }; }).sort((a, b) => (a.dibuat || 0) - (b.dibuat || 0));
        S.loaded = true; render();
      }, (e) => { console.error(e); toast("Gagal memuat data: " + (e.code || e.message), "bad"); }); };
    sub(); setInterval(sub, 60000);
  })();
}

// ---------- tampilan ----------
function render() {
  if (!S.pin) return vPin();
  if (!S.loaded) { app.innerHTML = `<div class="boot"><div class="spin"></div><p>Menyambungkan…</p></div>`; return; }
  const a = document.activeElement, fid = a && a.dataset && a.dataset.fid, sel = fid && a.selectionStart;
  const by = { dibuat: [], siap: [], diambil: [] }; for (const r of S.list) (by[r.status] || by.dibuat).push(r);
  by.siap.sort((x, y) => (y.siap || 0) - (x.siap || 0)); by.diambil.sort((x, y) => (y.diubah || 0) - (x.diubah || 0));
  const on = S.online && S.synced, T = [["dibuat", "Dimasak", "🔥"], ["siap", "Siap diambil", "✅"], ["diambil", "Sudah diambil", "🛍️"]];
  app.innerHTML = `
  <header class="pbar">${sawahArt("", "xMidYMid")}<div class="pbar-in"><span class="brand"><i>🌾</i>SAWAH SENJA <small>· Petugas</small></span><span class="sp"></span>
    <span class="live ${on ? "" : "off"}"><i></i>${on ? "Langsung" : S.online ? "Menyambung…" : "Offline"}</span>
    <a class="pill-l" href="./" target="_blank" rel="noopener">Papan pengunjung ↗</a>
    <button class="ib" data-act="atur" aria-label="Pengaturan" title="Pengaturan">⚙️</button></div></header>
  <main class="pwrap">
    ${S.manual ? `<form class="add" id="add" autocomplete="off">
      <div class="add-h"><h2>Tambah pesanan manual</h2><button type="button" class="ib dk" data-act="manual" aria-label="Tutup">✕</button></div>
      <div class="add-row">
        <label class="f nm"><span>Nama pemesan</span><input data-fid="nama" name="nama" maxlength="30" required placeholder="mis. Budi / Meja 7" value="${esc(S.form.nama)}" enterkeyhint="done"></label>
        <label class="f it"><span>Menu / catatan <em>(opsional)</em></span><input data-fid="item" name="item" maxlength="200" placeholder="mis. 2 Sate Taichan, 1 Es Teh" value="${esc(S.form.item)}" enterkeyhint="done"></label>
      </div>
      <div class="add-act"><button type="button" class="tg ${S.form.siap ? "on" : ""}" data-act="tsiap" aria-pressed="${S.form.siap}"><i></i>Langsung siap</button>
        <button type="submit" class="btn pri" ${S.adding ? "disabled" : ""}>${S.adding ? `<span class="spin s"></span>Menyimpan…` : `＋ Tambah ke ${S.form.siap ? "Siap" : "Dimasak"}`}</button></div>
    </form>` : `<div class="addbar"><span class="ab-i">🧾</span><p>Pesanan dari <b>kasir</b> otomatis muncul di <b>Dimasak</b>. Saat makanan diterima dari checker, cocokkan nama lalu tekan <b>✓ Siap</b>.</p><button class="btn gh sm" data-act="manual">＋ Tambah manual</button></div>`}
    <nav class="ptabs">${T.map(([k, t, ic]) => `<button class="ptab t-${k} ${S.tab === k ? "on" : ""}" data-tab="${k}">${ic} ${t.split(" ")[k === "diambil" ? 1 : 0].replace(/^d/, "D")} <b class="num">${by[k].length}</b></button>`).join("")}</nav>
    <div class="pcols">${T.map(([k, t, ic]) => `<section class="pcol c-${k} ${S.tab === k ? "on" : ""}"><h3>${ic} ${t} <b class="num">${by[k].length}</b></h3>
      ${by[k].length ? `<div class="plist">${(k === "diambil" ? by[k].slice(0, 30) : by[k]).map((r, i) => row(r, i + 1)).join("")}</div>` : `<div class="pempty">${k === "dibuat" ? "Belum ada pesanan yang dimasak." : k === "siap" ? "Belum ada pesanan siap." : "Belum ada yang diambil hari ini."}</div>`}</section>`).join("")}</div>
  </main>`;
  if (fid) { const n = app.querySelector(`[data-fid="${fid}"]`); if (n) { n.focus(); try { n.setSelectionRange(sel, sel); } catch (e) { /* abaikan */ } } }
}
function row(r, no) {
  const b = S.busy.has(r.id), k = r.status;
  const main = k === "dibuat" ? `<button class="btn go" data-st="siap" data-id="${r.id}" ${b ? "disabled" : ""}>✓ Siap</button>`
    : k === "siap" ? `<button class="btn gh sm" data-panggil="${r.id}" ${b || dingin(r) ? "disabled" : ""} title="Tamu belum datang? Panggil lagi di TV">📢 Panggil lagi</button><button class="btn take" data-st="diambil" data-id="${r.id}" ${b ? "disabled" : ""}>Diambil</button>`
    : `<button class="btn gh sm" data-st="siap" data-id="${r.id}" ${b ? "disabled" : ""}>↩ Kembalikan</button>`;
  const info = k === "dibuat" ? `#${no} · masuk ${jamDari(r.dibuat)} · <b class="${mnt(r.dibuat) >= 20 ? "late" : ""}">${lama(r.dibuat)}</b>` : k === "siap" ? `siap ${jamDari(r.siap)} · menunggu ${lama(r.siap)}${(r.panggilKe || 1) > 1 ? ` · <b>dipanggil ${r.panggilKe}×</b>` : ""}` : `diambil ${jamDari(r.diubah)}`;
  // pesanan baru (≤5 mnt) diberi tanda BARU & disorot 15 dtk pertama; pesanan Dimasak ≥2 jam diberi peringatan "sudah lama"
  // (kejadian 2026-11-30: sisa pesanan sore di urutan #1 ter-"Siap"-kan, padahal yang dimaksud pesanan terbaru di bawahnya)
  const umur = r.dibuat ? Date.now() - +r.dibuat : 0, baru = k === "dibuat" && r.dibuat && umur < 5 * 60000, basi = k === "dibuat" && mnt(r.dibuat) >= 120;
  const tanda = baru ? `<span class="tbaru">BARU</span>` : basi ? `<span class="tbasi">⚠️ LAMA</span>` : "";
  const warn = basi ? `<p class="pwarn">Sudah ${lama(r.dibuat)} di antrean. Cek apakah pesanan ini masih berlaku — kalau sudah selesai/batal, pakai tombol ⋯.</p>` : "";
  return `<article class="prow ${k} ${b ? "busy" : ""} ${baru ? "baru" : ""} ${baru && umur < 15000 ? "flash" : ""} ${basi ? "basi" : ""}"><div class="pt"><h4>${tanda}${esc(r.nama)}</h4>${r.item ? `<p>${esc(r.item)}</p>` : ""}<small>${info}</small>${warn}</div>
    <div class="pa">${b ? `<span class="spin s"></span>` : ""}${main}<button class="ib dk" data-menu="${r.id}" aria-label="Pilihan lain untuk ${esc(r.nama)}">⋯</button></div></article>`;
}

// ----- layar PIN -----
function vPin() {
  const dots = Array.from({ length: Math.max(4, S.pinIn.length) }, (_, i) => `<i class="${i < S.pinIn.length ? "on" : ""}"></i>`).join("");
  app.innerHTML = `<div class="pinwrap">${sawahArt("", "xMidYMax")}<div class="pincard ${S.pinErr ? "shake" : ""}">
    <span class="brand dark"><i>🌾</i>SAWAH SENJA</span><h1>Dasbor Petugas</h1><p>Masukkan PIN untuk mengisi status pesanan.</p>
    <div class="dots" aria-label="${S.pinIn.length} angka dimasukkan">${dots}</div><div class="perr" role="alert">${esc(S.pinErr)}</div>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button data-k="${k}">${k}</button>`).join("")}<button data-k="C" class="kf">Hapus</button><button data-k="0">0</button><button data-k="B" class="kf" aria-label="Hapus satu angka">⌫</button></div>
    <button class="btn pri wide" data-act="masuk" ${S.pinIn.length >= 4 && !S.masuk ? "" : "disabled"}>${S.masuk ? `<span class="spin s"></span>Memeriksa…` : "Masuk"}</button>
    <a class="back" href="./">← Kembali ke papan pengunjung</a></div></div>`;
}
async function masuk() {
  if (S.pinIn.length < 4 || S.masuk) return; S.masuk = true; S.pinErr = ""; vPin();
  try { await call("sawahSenjaSiapMasuk", { pin: S.pinIn }); S.pin = S.pinIn; try { localStorage.setItem(KEY, S.pin); } catch (e) { /* abaikan */ } S.pinIn = ""; S.masuk = false; live(); render(); }
  catch (e) { S.masuk = false; S.pinErr = e.message; S.pinIn = ""; vPin(); if (navigator.vibrate) navigator.vibrate(120); }
}
function keluar(msg) { S.pin = ""; try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ } S.pinErr = msg || ""; closeSheet(); vPin(); }

// ----- lembar: pilihan, ubah, pengaturan -----
function openSheet(h) { const m = $("#sheet"); m.innerHTML = `<div class="sh">${h}</div>`; m.hidden = false; const f = m.querySelector("input"); if (f) setTimeout(() => f.focus(), 50); }
function closeSheet() { const m = $("#sheet"); m.hidden = true; m.innerHTML = ""; m.onclick = m.onsubmit = null; }
function menu(id) {
  const r = S.list.find((x) => x.id === id); if (!r) return; const m = $("#sheet");
  const st = [["dibuat", "🔥 Pindah ke Dimasak"], ["siap", "✅ Pindah ke Siap"], ["diambil", "🛍️ Tandai sudah diambil"]].filter(([k]) => k !== r.status);
  openSheet(`<h3>${esc(r.nama)}</h3>${r.item ? `<p class="sub">${esc(r.item)}</p>` : ""}<div class="mlist">${st.map(([k, t]) => `<button data-mst="${k}">${t}</button>`).join("")}<button data-medit>✏️ Ubah nama / menu</button><button data-mdel class="dan">🗑️ Hapus pesanan</button></div><button class="btn gh wide" data-close>Tutup</button>`);
  m.onclick = (e) => { const t = e.target.closest("button"); if (e.target === m || (t && t.hasAttribute("data-close"))) return closeSheet(); if (!t) return;
    if (t.dataset.mst) { closeSheet(); setStatus(r, t.dataset.mst); }
    else if (t.hasAttribute("data-medit")) edit(r);
    else if (t.hasAttribute("data-mdel")) openSheetConfirm(r); };
}
function openSheetConfirm(r) {
  const m = $("#sheet"); openSheet(`<h3>Hapus pesanan?</h3><p class="sub">Pesanan <b>${esc(r.nama)}</b> akan hilang dari papan pengunjung. Gunakan ini untuk pesanan yang salah input atau batal.</p><div class="acts"><button class="btn gh" data-close>Batal</button><button class="btn dan" data-ok>Hapus</button></div>`);
  m.onclick = async (e) => { const t = e.target.closest("button"); if (e.target === m || (t && t.hasAttribute("data-close"))) return closeSheet(); if (t && t.hasAttribute("data-ok")) { closeSheet(); busy(r.id, true); await aksi({ aksi: "hapus", id: r.id }, `Pesanan ${r.nama} dihapus`); busy(r.id, false); } };
}
function edit(r) {
  const m = $("#sheet"); openSheet(`<h3>Ubah pesanan</h3><form id="fe"><label class="f"><span>Nama pemesan</span><input name="nama" maxlength="30" required value="${esc(r.nama)}"></label><label class="f"><span>Menu / catatan</span><input name="item" maxlength="200" value="${esc(r.item || "")}"></label><div class="acts"><button type="button" class="btn gh" data-close>Batal</button><button class="btn pri">Simpan</button></div></form>`);
  m.onclick = (e) => { const t = e.target.closest("button"); if (e.target === m || (t && t.hasAttribute("data-close"))) closeSheet(); };
  m.onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target), nama = String(f.get("nama")).trim(); if (!nama) return; closeSheet(); busy(r.id, true); await aksi({ aksi: "ubah", id: r.id, nama, item: String(f.get("item") || "") }, "Pesanan diperbarui"); busy(r.id, false); };
}
function atur() {
  const m = $("#sheet"); openSheet(`<h3>Pengaturan</h3><p class="sub">Ganti PIN petugas. Semua perangkat yang masih memakai PIN lama otomatis harus masuk lagi.</p>
    <form id="fp"><label class="f"><span>PIN sekarang</span><input name="pin" type="password" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="current-password"></label>
    <label class="f"><span>PIN baru (4-6 angka)</span><input name="baru" type="password" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="new-password"></label>
    <label class="f"><span>Ulangi PIN baru</span><input name="ulang" type="password" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="new-password"></label>
    <div class="perr" id="pe"></div><div class="acts"><button type="button" class="btn gh" data-close>Tutup</button><button class="btn pri" id="pb">Simpan PIN</button></div></form>
    <div class="links"><a href="./" target="_blank" rel="noopener">📱 Papan pengunjung</a><a href="./tv.html" target="_blank" rel="noopener">📺 Layar TV (QR + siap diambil)</a><a href="./poster.html" target="_blank" rel="noopener" style="grid-column:1/-1">🖨️ Poster &amp; kartu meja QR (cetak)</a></div>
    <button class="btn gh wide" data-act2="keluar">Keluar dari perangkat ini</button>`);
  m.onclick = (e) => { const t = e.target.closest("button"); if (e.target === m || (t && t.hasAttribute("data-close"))) closeSheet(); else if (t && t.dataset.act2 === "keluar") keluar(); };
  m.onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(e.target), pin = String(f.get("pin")), baru = String(f.get("baru")), pe = $("#pe");
    if (!/^\d{4,6}$/.test(baru)) { pe.textContent = "PIN baru harus 4-6 angka."; return; } if (baru !== String(f.get("ulang"))) { pe.textContent = "Ulangan PIN baru tidak sama."; return; }
    if (baru === pin) { pe.textContent = "PIN baru sama dengan PIN sekarang."; return; }
    const b = $("#pb"); b.disabled = true; b.textContent = "Menyimpan…";
    try { await call("sawahSenjaSiapGantiPin", { pin, baru }); S.pin = baru; try { localStorage.setItem(KEY, baru); } catch (er) { /* abaikan */ } closeSheet(); toast("PIN berhasil diganti", "ok"); }
    catch (er) { pe.textContent = er.message; b.disabled = false; b.textContent = "Simpan PIN"; }
  };
}

// ----- aksi -----
// jeda 15 dtk antar-panggilan (TV butuh ±15 dtk untuk satu panggilan)
const dingin = (r) => { const t = Math.max(r.dipanggil ? +toD(r.dipanggil) || +r.dipanggil : 0, r.siap ? +r.siap : 0); return t && Date.now() - t < 15000; };
async function panggilLagi(r) { busy(r.id, true); await aksi({ aksi: "panggil", id: r.id }, `${r.nama} dipanggil lagi di TV`); busy(r.id, false); setTimeout(render, 15500); }
function busy(id, on) { if (on) S.busy.add(id); else S.busy.delete(id); render(); }
async function setStatus(r, st) {
  const from = r.status; busy(r.id, true);
  const msg = st === "siap" ? `📢 ${r.nama} ditandai SIAP — TV memanggil nama ini` : st === "diambil" ? `${r.nama} sudah diambil` : `${r.nama} kembali ke Dimasak`;
  await aksi({ aksi: "status", id: r.id, status: st }, msg, () => { busy(r.id, true); aksi({ aksi: "status", id: r.id, status: from }, `Dibatalkan: ${r.nama} kembali ke ${from === "dibuat" ? "Dimasak" : from === "siap" ? "Siap" : "Diambil"}`).finally(() => busy(r.id, false)); });
  busy(r.id, false);
}
app.addEventListener("submit", async (e) => {
  if (e.target.id !== "add") return; e.preventDefault(); const f = S.form; f.nama = f.nama.trim(); if (!f.nama || S.adding) return;
  S.adding = true; render(); const siap = f.siap, nama = f.nama;
  const ok = await aksi({ aksi: "tambah", nama, item: f.item, siap }, `${nama} masuk ke ${siap ? "Siap" : "Dimasak"}`);
  S.adding = false; if (ok) { S.form = { nama: "", item: "", siap: false }; S.tab = siap ? "siap" : "dibuat"; } render(); if (ok) { const n = $('[data-fid="nama"]'); if (n) n.focus(); }
});
app.addEventListener("input", (e) => { const k = e.target.dataset && e.target.dataset.fid; if (k === "nama" || k === "item") S.form[k] = e.target.value; });
app.addEventListener("click", (e) => {
  const t = e.target.closest("button, a"); if (!t) return; const d = t.dataset;
  if (d.k) { if (S.masuk) return; if (d.k === "C") S.pinIn = ""; else if (d.k === "B") S.pinIn = S.pinIn.slice(0, -1); else if (S.pinIn.length < 6) S.pinIn += d.k; S.pinErr = ""; if (navigator.vibrate) navigator.vibrate(6); vPin(); }
  else if (d.act === "masuk") masuk();
  else if (d.act === "tsiap") { S.form.siap = !S.form.siap; render(); }
  else if (d.act === "manual") { S.manual = !S.manual; render(); if (S.manual) { const n = $('[data-fid="nama"]'); if (n) n.focus(); } }
  else if (d.act === "atur") atur();
  else if (d.tab) { S.tab = d.tab; render(); }
  else if (d.st) { const r = S.list.find((x) => x.id === d.id); if (r) setStatus(r, d.st); }
  else if (d.panggil) { const r = S.list.find((x) => x.id === d.panggil); if (r) panggilLagi(r); }
  else if (d.menu) menu(d.menu);
});
addEventListener("keydown", (e) => {
  if (!$("#sheet").hidden) { if (e.key === "Escape") closeSheet(); return; }
  if (S.pin) return; if (/^\d$/.test(e.key) && S.pinIn.length < 6) { S.pinIn += e.key; S.pinErr = ""; vPin(); } else if (e.key === "Backspace") { S.pinIn = S.pinIn.slice(0, -1); vPin(); } else if (e.key === "Enter") masuk();
});
addEventListener("online", () => { S.online = true; render(); }); addEventListener("offline", () => { S.online = false; render(); });
setInterval(() => { if (S.pin && S.loaded && !document.activeElement?.dataset?.fid && $("#sheet").hidden) render(); }, 30000);

function toast(msg, kind = "", btn, fn) {
  const t = document.createElement("div"); t.className = "toast " + kind + (btn ? " undo" : ""); t.innerHTML = `<span>${esc(msg)}</span>${btn ? `<button>${esc(btn)}</button>` : ""}`; $("#toasts").prepend(t);
  const kill = () => { t.classList.add("out"); setTimeout(() => t.remove(), 250); }; if (btn) t.querySelector("button").onclick = () => { fn(); kill(); };
  setTimeout(kill, btn ? 10000 : 3200);   // 10 dtk untuk membatalkan salah tekan while ($("#toasts").children.length > 3) $("#toasts").lastChild.remove();
}

if (S.pin) {   // PIN tersimpan: langsung masuk, tapi periksa diam-diam apakah PIN masih berlaku
  live(); render();
  call("sawahSenjaSiapMasuk", { pin: S.pin }).catch((e) => { if (e.code === "PERMISSION_DENIED" || e.code === "INVALID_ARGUMENT") keluar("PIN sudah diganti. Masukkan PIN yang baru."); });
} else vPin();
window.__petugas = S;
