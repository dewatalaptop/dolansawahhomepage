// Ilustrasi sawah senja (sama dengan Stok Sawah Senja)
export function sawahArt(cls = "", align = "xMidYMax") {
  return `<svg class="art ${cls}" viewBox="0 0 1200 360" preserveAspectRatio="${align} slice" aria-hidden="true">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B2A6B"/><stop offset=".45" stop-color="#C2477A"/><stop offset=".8" stop-color="#FF8A3D"/><stop offset="1" stop-color="#FFC66B"/></linearGradient>
  <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF4C2"/><stop offset=".55" stop-color="#FFD36B"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient>
  <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6F8F3A"/><stop offset="1" stop-color="#4C6E2A"/></linearGradient>
  <linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4E8A3A"/><stop offset="1" stop-color="#2F6B2E"/></linearGradient>
  <linearGradient id="h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2F7A3A"/><stop offset="1" stop-color="#1D5230"/></linearGradient>
  <linearGradient id="wat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB86B" stop-opacity=".85"/><stop offset="1" stop-color="#C2477A" stop-opacity=".5"/></linearGradient></defs>
  <rect width="1200" height="360" fill="url(#sky)"/>
  <circle class="sunglow" cx="820" cy="190" r="150" fill="url(#sun)"/><circle cx="820" cy="190" r="54" fill="#FFE9A8"/>
  <g class="clouds" fill="#FFD9C2" opacity=".55"><ellipse cx="200" cy="80" rx="90" ry="14"/><ellipse cx="250" cy="70" rx="50" ry="14"/><ellipse cx="620" cy="110" rx="110" ry="12"/><ellipse cx="1040" cy="70" rx="80" ry="12"/><ellipse cx="1000" cy="62" rx="40" ry="11"/></g>
  <g class="birds" fill="none" stroke="#3B2A6B" stroke-width="2.4" stroke-linecap="round"><path d="M560 120q8-8 16 0q8-8 16 0"/><path d="M600 100q6-6 12 0q6-6 12 0"/><path d="M640 132q5-5 10 0q5-5 10 0"/></g>
  <path d="M0 230 Q 180 180 360 215 T 760 205 T 1200 200 V360 H0z" fill="#7C6BA8" opacity=".55"/>
  <path d="M0 250 Q 220 205 470 240 T 900 232 T 1200 236 V360 H0z" fill="url(#h1)"/>
  <g stroke="#89A84B" stroke-width="2" fill="none" opacity=".7"><path d="M0 262 Q 230 222 470 254 T 900 248 T 1200 252"/><path d="M0 276 Q 230 238 470 268 T 900 262 T 1200 266"/></g>
  <path d="M0 286 Q 260 250 560 280 T 1200 270 V360 H0z" fill="url(#h2)"/>
  <path d="M120 300 Q 420 268 700 296 T 1200 292 V320 Q 900 300 600 318 T 120 318z" fill="url(#wat)"/>
  <g stroke="#6BAE4E" stroke-width="2.2" fill="none" opacity=".8"><path d="M0 298 Q 260 262 560 292 T 1200 282"/><path d="M0 330 Q 300 300 640 326 T 1200 318"/></g>
  <path d="M0 322 Q 300 296 640 320 T 1200 312 V360 H0z" fill="url(#h3)"/>
  <g transform="translate(1060 246) scale(.8)"><path d="M-30 0 L0 -26 L30 0z" fill="#5B3A22"/><rect x="-22" y="0" width="44" height="22" fill="#8A5A32"/><rect x="-6" y="8" width="12" height="14" fill="#3B2414"/><path d="M-36 2 L0 -30 L36 2" stroke="#3B2414" stroke-width="3" fill="none"/></g>
  <g fill="#1D5230">${Array.from({ length: 34 }, (_, i) => { const x = 20 + i * 36 + (i % 3) * 7, y = 352 - (i % 4) * 5; return `<path d="M${x} ${y} q3 -16 0 -26 M${x} ${y} q-8 -10 -12 -18 M${x} ${y} q8 -10 12 -18" stroke="#2F7A3A" stroke-width="2" fill="none" class="padi" style="animation-delay:${(i % 7) * 0.3}s"/>`; }).join("")}</g>
  </svg>`;
}
