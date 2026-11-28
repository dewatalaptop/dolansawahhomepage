// Pencocokan nama pemesan untuk papan pelanggan.
// Nama ditulis kasir dengan cepat, jadi ejaan pelanggan dan kasir sering berbeda sedikit
// ("Muhammad"/"Muhamad", "Joko"/"Djoko", "Budi"/"Bdui", "Bu Sari"/"Sari"). Pencocokan ini:
//  - membandingkan per KATA (bukan potongan huruf, agar "Rina" tidak cocok dengan "Karina");
//  - mengabaikan sapaan (pak, bu, mas, mbak, …);
//  - menyamakan ejaan lama/ganda (oe→u, dj→j, tj→c, huruf dobel, y di akhir → i);
//  - menoleransi 1 salah ketik (2 untuk nama ≥ 7 huruf), termasuk dua huruf tertukar.
// Hasilnya hanya KANDIDAT: pelanggan tetap memilih pesanannya sendiri dari menu yang dipesan.

export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const SAPAAN = new Set(["pak", "bu", "ibu", "bapak", "mas", "mbak", "mba", "kak", "kakak", "bang", "abang", "dik", "adik", "om", "tante", "teh", "aa", "cak", "ning", "keluarga", "kel", "bpk", "sdr"]);
const kata = (s) => { const w = norm(s).split(" ").filter(Boolean), t = w.filter((x) => !SAPAAN.has(x)); return t.length ? t : w; };
const bunyi = (w) => w.replace(/oe/g, "u").replace(/dj/g, "j").replace(/tj/g, "c").replace(/sj/g, "sy").replace(/ch/g, "c").replace(/ph/g, "f").replace(/th/g, "t").replace(/kh/g, "k").replace(/q/g, "k").replace(/v/g, "f").replace(/(.)\1+/g, "$1").replace(/y$/, "i");

// jarak Damerau–Levenshtein (versi OSA): sisip, hapus, ganti, dan tukar dua huruf bersebelahan = 1
export function jarak(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}

// 3 = sama (termasuk beda ejaan lama/huruf dobel) · 2 = awal kata (masih mengetik) · 1 = mirip (salah ketik) · 0 = tidak
function kataCocok(q, w) {
  if (/^\d+$/.test(q) || /^\d+$/.test(w)) return q === w ? 3 : 0;   // nomor meja harus persis
  if (q === w) return 3;
  const bq = bunyi(q), bw = bunyi(w); if (bq === bw) return 3;
  if (q.length >= 3 && (w.startsWith(q) || bw.startsWith(bq))) return 2;
  const batas = bq.length >= 7 ? 2 : bq.length >= 4 ? 1 : 0;
  return batas && jarak(bq, bw) <= batas ? 1 : 0;
}

// Tingkat kecocokan sebuah nama dengan ketikan pelanggan: setiap kata ketikan harus cocok dengan salah satu kata nama.
export function tingkat(ketik, nama) {
  const q = kata(ketik); if (!q.length || norm(ketik).replace(/ /g, "").length < 2) return 0;
  const w = kata(nama); let min = 3;
  for (const x of q) { let best = 0; for (const y of w) best = Math.max(best, kataCocok(x, y)); if (!best) return 0; min = Math.min(min, best); }
  return min;
}

// Kandidat pesanan untuk ketikan: diurutkan dari yang paling mirip, lalu dari yang paling awal dipesan.
export const kandidat = (ketik, list) => list.map((r) => ({ r, t: tingkat(ketik, r.nama) })).filter((x) => x.t > 0)
  .sort((a, b) => b.t - a.t || (a.r.dibuat || 0) - (b.r.dibuat || 0));
