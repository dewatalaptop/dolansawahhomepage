// Waktu tepercaya untuk papan, layar TV, dan dasbor petugas.
// Perangkat murah (TV box, tablet konter) sering salah jam atau zona waktunya. Akibatnya:
//  - kueri "pesanan hari ini" bisa mundur > 36 jam → ditolak aturan privasi Firestore (layar kosong terus),
//  - jam di layar salah, "x mnt lalu" kacau.
// Maka selisih jam diambil dari header Date server situs sendiri, dan "hari ini" dihitung dalam WIB (UTC+7).
const WIB = 7 * 3600e3, TZ = "Asia/Jakarta";
let OFF = 0;
export const sekarang = () => Date.now() + OFF;
export async function sinkron() {
  try {
    const r = await fetch(location.pathname + "?jam=" + Date.now(), { method: "HEAD", cache: "no-store" });
    const d = Date.parse(r.headers.get("date") || ""); if (d) { const o = d - Date.now(); OFF = Math.abs(o) > 30000 ? o : 0; }   // abaikan selisih kecil (latensi)
  } catch (e) { /* tanpa jaringan: pakai jam perangkat */ }
  return OFF;
}
export const awalHari = () => new Date(Math.floor((sekarang() + WIB) / 864e5) * 864e5 - WIB);   // 00.00 WIB hari ini
export const menit = (d) => (d ? Math.max(0, Math.floor((sekarang() - d) / 60000)) : 0);
export const jamDari = (d) => (d ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).replace(".", ":") : "");
export const jamKini = () => jamDari(new Date(sekarang()));
export const tanggalKini = () => new Date(sekarang()).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
export const jamWIB = () => new Date(sekarang() + WIB).getUTCHours() + new Date(sekarang() + WIB).getUTCMinutes() / 60;
