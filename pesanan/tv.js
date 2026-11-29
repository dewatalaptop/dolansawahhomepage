// Layar TV Sawah Senja — daftar pesanan SIAP DIAMBIL + QR ke halaman pelanggan. Hanya membaca Firestore.
//   sawahSenjaSiap/{id} { nama, item?, status: "dibuat" | "siap" | "diambil", dibuat, siap? }
// ?demo = contoh data bergerak (tanpa Firestore) · ?ringan = matikan animasi latar (untuk TV/box yang lambat)
const Q = new URLSearchParams(location.search), DEMO = Q.has("demo");
const COL = "sawahSenjaSiap", PER = 8, GANTI_HAL = 9000, BARU_MNT = 2, SOROT_MS = 6500;
if (Q.has("ringan")) document.documentElement.classList.add("ringan");

const S = { siap: [], nDibuat: 0, loaded: false, online: navigator.onLine, synced: DEMO, err: "", seen: new Map(), shown: new Set(), page: 0, sound: false, queue: [], spotOn: false, lastCount: -1 };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toD = (t) => (t && t.toDate ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : null);
const mnt = (d) => (d ? Math.max(0, Math.floor((Date.now() - d) / 60000)) : 0);
const lalu = (d) => { const m = mnt(d); return m < 1 ? "baru saja" : m < 60 ? `${m} mnt lalu` : `${Math.floor(m / 60)} jam lalu`; };
const inisial = (n) => String(n).trim().split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w.match(/[a-z0-9]/i)[0]).join("").toUpperCase() || "?";
const WARNA = ["#2F8F46", "#E8742A", "#3BA55C", "#D9622B", "#1E7A3D", "#F29A38"];
const warna = (n) => { let h = 0; for (const c of String(n).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return WARNA[h % WARNA.length]; };
const ukur = (n, a, b) => (n.length > b ? "l2" : n.length > a ? "l1" : "");

// ---------- skala panggung 1920×1080 ----------
const fit = () => document.documentElement.style.setProperty("--s", Math.min(innerWidth / 1920, innerHeight / 1080));
addEventListener("resize", fit); fit();

// ---------- latar: sawah senja beranimasi (SVG) ----------
function scene() {
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);   // acak tetap agar tampilan konsisten
  const W = 1920, sunX = 408, sunY = 600;
  const cloud = (y, s, d, o, op) => `<g class="cloud" style="--d:${d}s;--o:${o}s"><g transform="translate(0 ${y}) scale(${s})" fill="#FFF4E0" opacity="${op}"><ellipse cx="120" cy="40" rx="120" ry="34"/><ellipse cx="70" cy="22" rx="60" ry="40"/><ellipse cx="150" cy="10" rx="72" ry="50"/><ellipse cx="220" cy="34" rx="70" ry="34"/></g></g>`;
  const terr = ["#A6D468", "#86C255", "#66AC46", "#4D963C", "#3A8033", "#2A6A2C"];
  let land = "";
  terr.forEach((c, i) => {
    const y0 = 640 + i * 78, A = 14 + i * 3, P = 210 + i * 40, ph = i * 1.7, pts = [];
    for (let x = 0; x <= W; x += 40) pts.push(`${x} ${(y0 + A * Math.sin(x / P + ph) + (x / W) * (i % 2 ? 18 : -18)).toFixed(1)}`);
    land += `<path d="M${pts.join(" L")} L${W} 1080 L0 1080Z" fill="${c}"/><path class="shim" d="M${pts.join(" L")}" fill="none" stroke="#FFE7B0" stroke-width="${3 + i * .6}" stroke-linecap="round" opacity="${.7 - i * .07}" style="animation-delay:${-i * 1.3}s"/>`;
    // barisan bibit padi di tiap petak
    for (let x = 20 + (i % 2) * 30; x < W; x += 60 - i * 4) { const y = y0 + A * Math.sin(x / P + ph) + (x / W) * (i % 2 ? 18 : -18) + 22 + i * 3; land += `<path d="M${x} ${y.toFixed(0)} l-4 -${8 + i * 2} M${x} ${y.toFixed(0)} l0 -${10 + i * 2} M${x} ${y.toFixed(0)} l4 -${8 + i * 2}" stroke="${i < 2 ? "#5E9E3A" : "#24572A"}" stroke-width="${2 + i * .4}" stroke-linecap="round" opacity=".55"/>`; }
  });
  let rays = ""; for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, b = a + 0.07; rays += `<path d="M0 0 L${(Math.cos(a) * 1100).toFixed(0)} ${(Math.sin(a) * 1100).toFixed(0)} L${(Math.cos(b) * 1100).toFixed(0)} ${(Math.sin(b) * 1100).toFixed(0)}Z"/>`; }
  let clumps = "";
  for (let k = 0; k < 26; k++) {
    const x = k * 76 + rnd() * 30, base = 1080, d = (2.6 + rnd() * 1.8).toFixed(2), o = (-rnd() * 3).toFixed(2); let g = "";
    for (let j = 0; j < 5; j++) {
      const sx = x + j * 9 - 18, h = 110 + rnd() * 90, lean = (j - 2) * 12 + (rnd() - .5) * 14, tx = sx + lean, ty = base - h;
      g += `<path d="M${sx.toFixed(0)} ${base} Q${(sx + lean * .3).toFixed(0)} ${(base - h * .55).toFixed(0)} ${tx.toFixed(0)} ${ty.toFixed(0)}" stroke="${j % 2 ? "#2E6B2B" : "#3F8A35"}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      if (j % 2 === 0) { const dir = lean >= 0 ? 1 : -1; for (let q = 0; q < 5; q++) g += `<ellipse cx="${(tx + dir * (6 + q * 7)).toFixed(0)}" cy="${(ty + 6 + q * 9).toFixed(0)}" rx="6" ry="3.6" fill="${q % 2 ? "#E9B949" : "#F2C95A"}" transform="rotate(${dir * 55} ${(tx + dir * (6 + q * 7)).toFixed(0)} ${(ty + 6 + q * 9).toFixed(0)})"/>`; }
      else g += `<path d="M${tx.toFixed(0)} ${ty.toFixed(0)} q${lean > 0 ? 30 : -30} 10 ${lean > 0 ? 44 : -44} 40" stroke="#4E9A3B" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    clumps += `<g class="clump" style="--d:${d}s;--o:${o}s">${g}</g>`;
  }
  let flies = ""; for (let k = 0; k < 20; k++) flies += `<circle class="fly" cx="${(rnd() * W).toFixed(0)}" cy="${(760 + rnd() * 260).toFixed(0)}" r="${(9 + rnd() * 9).toFixed(0)}" fill="url(#tvFly)" style="--d:${(6 + rnd() * 6).toFixed(1)}s;--o:${(-rnd() * 10).toFixed(1)}s;--x:${((rnd() - .5) * 120).toFixed(0)}px"/>`;
  // lampu gantung di atas
  let bulbs = "", wire = "M-20 6"; const seg = 4;
  for (let s = 0; s < seg; s++) { const x0 = -20 + s * 490, x1 = x0 + 490; wire += ` Q${x0 + 245} 70 ${x1} 6`; for (let k = 1; k < 8; k++) { const t = k / 8, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + 245) + t * t * x1, y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 70 + t * t * 6; bulbs += `<g class="bulb" style="--o:${(-rnd() * 2.4).toFixed(2)}s"><circle cx="${x.toFixed(0)}" cy="${(y + 14).toFixed(0)}" r="16" fill="url(#tvBulb)"/><circle cx="${x.toFixed(0)}" cy="${(y + 12).toFixed(0)}" r="6.5" fill="${k % 3 === 0 ? "#9EF08A" : "#FFE38A"}"/></g>`; } }
  // saung kecil + asap sate di kanan (terlihat di sela panel)
  const saung = `<g transform="translate(1600 568)"><path d="M-70 40 L0 -20 L70 40Z" fill="#7A3E1E"/><path d="M-60 40 L0 -8 L60 40Z" fill="#9C5428"/><rect x="-46" y="40" width="8" height="54" fill="#5B2E14"/><rect x="38" y="40" width="8" height="54" fill="#5B2E14"/><rect x="-50" y="70" width="100" height="8" fill="#6E3818"/><circle cx="-20" cy="56" r="7" fill="#FFD27A"/><circle cx="20" cy="56" r="7" fill="#FFD27A"/></g>
    ${[0, 1.6, 3.2].map((o, i) => `<circle class="smoke" cx="${1590 + i * 16}" cy="560" r="16" fill="#FFF4E0" style="--o:${-o}s"/>`).join("")}`;
  return `<svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"><defs>
    <linearGradient id="tvSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9441D"/><stop offset=".3" stop-color="#E8702C"/><stop offset=".52" stop-color="#FFA94E"/><stop offset=".66" stop-color="#FFD594"/></linearGradient>
    <radialGradient id="tvSun"><stop offset="0" stop-color="#FFFDF0"/><stop offset=".6" stop-color="#FFE9A8"/><stop offset="1" stop-color="#FFC45E"/></radialGradient>
    <radialGradient id="tvGlow"><stop offset="0" stop-color="#FFF6D2" stop-opacity=".95"/><stop offset=".35" stop-color="#FFDB8A" stop-opacity=".55"/><stop offset="1" stop-color="#FFB255" stop-opacity="0"/></radialGradient>
    <radialGradient id="tvFly"><stop offset="0" stop-color="#FFFBD8"/><stop offset=".3" stop-color="#FFE873" stop-opacity=".85"/><stop offset="1" stop-color="#FFD23F" stop-opacity="0"/></radialGradient>
    <radialGradient id="tvBulb"><stop offset="0" stop-color="#FFF3B0" stop-opacity=".9"/><stop offset="1" stop-color="#FFC45E" stop-opacity="0"/></radialGradient>
    <linearGradient id="tvVig" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#0B2A17" stop-opacity="0"/><stop offset="1" stop-color="#0B2A17" stop-opacity=".5"/></linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#tvSky)"/>
  <g transform="translate(${sunX} ${sunY})"><g class="rays" fill="#FFF3CF" opacity=".16">${rays}</g></g>
  <circle class="glow" cx="${sunX}" cy="${sunY}" r="460" fill="url(#tvGlow)"/>
  <circle cx="${sunX}" cy="${sunY}" r="170" fill="url(#tvSun)"/>
  ${cloud(150, 1.1, 150, -20, .75)}${cloud(250, .8, 120, -70, .6)}${cloud(110, .6, 100, -45, .55)}${cloud(320, 1.3, 180, -130, .5)}
  <g class="flock" style="--o:-8s">${[0, 1, 2, 3].map((k) => `<path class="bird" style="animation-delay:${k * .12}s" d="M${k * 46} ${(k % 2) * 18} q12 -12 24 0 q12 -12 24 0" stroke="#6E2A10" stroke-width="4" fill="none" stroke-linecap="round" transform="translate(0 200)"/>`).join("")}</g>
  <path d="M760 650 L1130 470 Q1180 446 1230 470 L1620 650Z" fill="#A24E28" opacity=".5"/>
  <path d="M1100 650 Q1350 560 1600 610 T1920 600 L1920 680 L1100 680Z" fill="#7E9E48" opacity=".75"/>
  <path d="M0 660 Q240 590 520 640 T980 650 L980 700 L0 700Z" fill="#94BE58"/>
  ${saung}
  ${land}
  <rect width="1920" height="1080" fill="url(#tvVig)"/>
  ${flies}
  ${clumps}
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
  const d = new Date();
  $("#clock").textContent = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  $("#date").textContent = d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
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
    let unsub = null, day = "";
    const sub = () => {   // aturan baca mewajibkan filter "hari ini"; ganti langganan saat tengah malam
      const d0 = new Date(); d0.setHours(0, 0, 0, 0); if (d0.toDateString() === day) return; day = d0.toDateString(); if (unsub) unsub();
      unsub = F.onSnapshot(F.query(F.collection(db, COL), F.where("dibuat", ">=", F.Timestamp.fromDate(d0)), F.orderBy("dibuat", "asc"), F.limit(300)), { includeMetadataChanges: true }, (snap) => {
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
let pageTimer = null;
function render() {
  if (!S.loaded) return;
  const n = S.siap.length, pages = Math.max(1, Math.ceil(n / PER)); if (S.page >= pages) S.page = 0;
  const vis = S.siap.slice(S.page * PER, S.page * PER + PER), one = n <= 4;
  const cook = `<span class="cook"><span class="pan">🍳<i></i><i></i><i></i></span>Sedang dimasak <b>${S.nDibuat}</b></span>`;
  let body;
  if (!n) body = `<div class="empty"><div class="ill"><div class="steam"><i></i><i></i><i></i></div><div class="wok"><div class="food"><i></i><i></i><i></i><i></i></div></div><div class="fire"><i></i><i></i><i></i></div></div>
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
  clearInterval(pageTimer);
  if (pages > 1) pageTimer = setInterval(() => { S.page = (S.page + 1) % pages; render(); const l = $("#list"); if (l) l.classList.add("flip"); }, GANTI_HAL);
}
setInterval(() => { if (!S.spotOn) render(); }, 30000);   // perbarui "x mnt lalu" dan tanda BARU

// ---------- sorotan pesanan baru siap ----------
function sorot(fresh) {
  S.queue.push(fresh); if (!S.spotOn) nextSpot();
}
function nextSpot() {
  const grp = S.queue.shift(); if (!grp) { S.spotOn = false; return; }
  S.spotOn = true; const sp = $("#spot"), first = grp[0];
  const cf = Array.from({ length: 46 }, (_, i) => `<i style="--x:${(i * 37) % 100};--c:${["#E8742A", "#3BA55C", "#FFC23F", "#F29A38", "#2F8F46"][i % 5]};--d:${(2.2 + (i % 7) * .25).toFixed(2)}s;--o:${((i % 9) * .12).toFixed(2)}s;--r:${(i % 2 ? 1 : -1) * (240 + i * 13)}deg"></i>`).join("");
  sp.innerHTML = `<div class="spc"><div class="cf" aria-hidden="true">${cf}</div><div class="big">🎉</div><br><span class="spk">✓ PESANAN SIAP DIAMBIL</span>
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
setInterval(() => { const d = new Date(); if (d.getHours() === 4 && d.getMinutes() === 0 && performance.now() > 120000) location.reload(); }, 50000);

liveChip();
if (DEMO) demo(); else live();
window.__tv = S;
