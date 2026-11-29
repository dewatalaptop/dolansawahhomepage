// Ilustrasi sawah senja — SAMA dengan layar TV: latar dari Gemini (tv-latar.webp) + lapisan hijau tua agar teks putih
// terbaca + lampu gantung. Dipakai sebagai latar kepala halaman (papan pelanggan, petugas, poster, aplikasi stok).
const LATAR = new URL("tv-latar.webp", import.meta.url).href;
const POS = { xMidYMax: "50% 80%", xMidYMid: "50% 45%", xMidYMin: "50% 10%" };
let lampuSvg = null;
function lampu() {
  if (lampuSvg) return lampuSvg;
  let wire = "M-20 4", bulbs = "";
  for (let s = 0; s < 4; s++) { const x0 = -20 + s * 310, x1 = x0 + 310; wire += ` Q${x0 + 155} 34 ${x1} 4`;
    for (let k = 1; k < 6; k++) { const t = k / 6, x = ((1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + 155) + t * t * x1).toFixed(0), y = ((1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 34 + t * t * 4 + 8).toFixed(0);
      bulbs += `<circle cx="${x}" cy="${y}" r="11" fill="url(#lmpG)"/><circle cx="${x}" cy="${y}" r="4.2" fill="${k % 3 === 0 ? "#9EF08A" : "#FFE38A"}"/>`; } }
  return (lampuSvg = `<svg viewBox="0 0 1200 52" preserveAspectRatio="xMidYMin slice" style="position:absolute;left:0;top:0;width:100%;height:46px;pointer-events:none"><defs><radialGradient id="lmpG"><stop offset="0" stop-color="#FFF3B0" stop-opacity=".85"/><stop offset="1" stop-color="#FFC45E" stop-opacity="0"/></radialGradient></defs><path d="${wire}" stroke="#3B2414" stroke-width="2" fill="none" opacity=".8"/>${bulbs}</svg>`);
}
export function sawahArt(cls = "", align = "xMidYMax") {
  return `<div class="art ${cls}" aria-hidden="true" style="overflow:hidden;background:#2A6A35">
    <img src="${LATAR}" alt="" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${POS[align] || "50% 60%"}">
    <span style="position:absolute;inset:0;background:linear-gradient(100deg,rgba(10,38,22,.80) 0%,rgba(10,38,22,.48) 48%,rgba(10,38,22,.14) 100%),linear-gradient(0deg,rgba(10,38,22,.38),rgba(10,38,22,0) 50%)"></span>
    ${lampu()}
  </div>`;
}
