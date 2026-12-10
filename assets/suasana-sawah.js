// Suasana sawah untuk halaman utama: daun jatuh, kunang-kunang, padi bergoyang.
// Murni dekorasi: tidak menyentuh logika halaman, tidak bisa diklik.
(() => {
  if (window.__suasanaSawah) return; window.__suasanaSawah = true;
  const WARNA = [['#9fd46a', '#5f9e3c'], ['#c8d860', '#86a33a'], ['#f2c25a', '#d48a2c'], ['#e9a24e', '#b8642a'], ['#8cc96b', '#4f8a3a'], ['#f4d27a', '#c99a3a']];
  const daun = Array.from({ length: 10 }, (_, i) => {
    const [w, w2] = WARNA[i % WARNA.length];
    return `<i style="--x:${(i * 37 + 5) % 96}%;--d:${16 + (i * 5) % 11}s;--t:-${(i * 2.9).toFixed(1)}s;--geser:${i % 2 ? '' : '-'}${8 + (i * 7) % 18}vw">`
      + `<s style="--a:${2.6 + (i % 4) * 0.7}s"><b style="--u:${16 + (i * 3) % 10}px;--w:${w};--w2:${w2};--r:${3 + (i % 3) * 1.4}s"></b></s></i>`;
  }).join('');
  const kunang = Array.from({ length: 14 }, (_, i) =>
    `<i style="--x:${(i * 29 + 4) % 95}%;--y:${38 + (i * 17) % 55}%;--s:${4 + (i % 3)}px;--d:${6 + (i * 3) % 7}s;--k:${2.5 + (i % 4) * 0.9}s;--t:-${(i * 1.3).toFixed(1)}s;--dx:${(i % 2 ? 1 : -1) * (20 + (i * 11) % 40)}px;--dy:${-15 - (i * 7) % 35}px"></i>`).join('');

  const belakang = document.createElement('div');
  belakang.id = 'ss-belakang'; belakang.className = 'ss-lapis'; belakang.setAttribute('aria-hidden', 'true');
  belakang.innerHTML = `<div class="ss-kunang">${kunang}</div>
    <div class="ss-padi ss-padi-1"></div><div class="ss-padi ss-padi-2"></div><div class="ss-padi-dasar"></div>`;
  const depan = document.createElement('div');
  depan.id = 'ss-depan'; depan.className = 'ss-lapis'; depan.setAttribute('aria-hidden', 'true');
  depan.innerHTML = `<div class="ss-daun">${daun}</div>`;

  const pasang = () => { document.body.prepend(belakang); document.body.appendChild(depan); };
  if (document.body) pasang(); else document.addEventListener('DOMContentLoaded', pasang);
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('ss-diam', document.hidden));
})();
