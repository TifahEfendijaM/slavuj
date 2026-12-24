// A small sample of each look for the list of styles: one stroke of colour, made the way that look makes it.
const S = (inner) => `<svg viewBox="0 0 38 22" aria-hidden="true">${inner}</svg>`, B = '#2466e8', I = '#3b352f';
const BLOB = 'M3 12 C 4 5 13 3 20 4 S 35 4 35.4 11 C 35.6 17 27 19 19 18.6 S 2.6 18.6 3 12 Z';
const lines = (n, dx, w, c, o = 1) => `<path d="${Array.from({ length: n }, (_, i) => `M${(4 + i * dx).toFixed(1)} ${17.4 - (i % 3)} L${(9 + i * dx).toFixed(1)} ${4.4 + ((i * 2) % 3)}`).join('')}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none" opacity="${o}"/>`;
const dots = (list, c) => `<g fill="${c}">${list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const SWATCH = {
  watercolor: S(`<path d="${BLOB}" fill="${B}" opacity=".34"/><path d="M8 13 C 10 8 18 7 24 8 S 31 14 24 15.6 S 7 17 8 13 Z" fill="${B}" opacity=".34"/><path d="${BLOB}" fill="none" stroke="${B}" stroke-width="1.3" opacity=".6"/>`),
  pencil: S(lines(13, 2.2, 1.1, B, 0.85) + lines(7, 2.2, 1, B, 0.7)),
  crayon: S(lines(9, 3.1, 3.4, B, 0.82) + dots([[9, 9, 0.8], [15, 14, 0.7], [21, 8, 0.9], [26, 13, 0.7], [12, 15, 0.6], [30, 9, 0.8]], '#fffaf0')),
  gouache: S(`<path d="M3 6 C 12 4 26 4.6 35 5.4 C 34 9 35 13 34.6 17 C 24 18.4 12 18 3.6 17 C 4 13 3 10 3 6 Z" fill="${B}"/><path d="M7 9 C 14 7.8 22 8.2 30 8.6" stroke="#6f9bf5" stroke-width="2" stroke-linecap="round" fill="none"/>`),
  spray: S(`<ellipse cx="19" cy="11" rx="10" ry="5.4" fill="${B}" opacity=".5"/><ellipse cx="19" cy="11" rx="6.4" ry="3.6" fill="${B}" opacity=".7"/>` + dots([[5, 8, 0.8], [7, 14, 1], [10, 5, 0.9], [13, 18, 0.8], [27, 4.4, 0.9], [30, 15, 1], [33, 9, 0.8], [24, 18.4, 0.8], [19, 3, 0.7], [8.6, 10.6, 0.8], [30, 11, 0.9], [35, 13, 0.6]], B)),
  pixel: S(`<path d="M4 8 H8 V4 H24 V8 H32 V12 H36 V16 H28 V20 H12 V16 H4 Z" fill="${B}"/><path d="M12 8 H20 V12 H12 Z" fill="#6f9bf5"/><path d="M24 12 H28 V16 H20 V16 H24 Z" fill="#1a4fc0"/>`),
  cel: S(`<path d="${BLOB}" fill="${B}"/><path d="M5 14 C 14 17 28 16 35.2 9 C 36 17 27 19 19 18.6 C 12 18.4 6 18 5 14 Z" fill="#1a4fc0"/><path d="${BLOB}" fill="none" stroke="${I}" stroke-width="2"/>`),
  comic: S(`<path d="${BLOB}" fill="#9dbbf7"/>` + dots([[9, 8, 1.5], [14, 8, 1.5], [19, 8, 1.5], [24, 8, 1.5], [29, 8, 1.5], [6.6, 12, 1.6], [11.6, 12, 1.7], [16.6, 12, 1.7], [21.6, 12, 1.7], [26.6, 12, 1.7], [31.6, 12, 1.6], [9, 16, 1.6], [14, 16, 1.7], [19, 16, 1.7], [24, 16, 1.7], [29, 16, 1.4]], B) + `<path d="${BLOB}" fill="none" stroke="${I}" stroke-width="2.2"/>`),
  // the looks that are a choice of colours: the same wash, in theirs
  sepia: S(`<path d="${BLOB}" fill="#a9825a" opacity=".55"/><path d="M8 13 C 10 8 18 7 24 8 S 31 14 24 15.6 S 7 17 8 13 Z" fill="#5b3c22" opacity=".5"/><path d="${BLOB}" fill="none" stroke="#4a3220" stroke-width="1.3" opacity=".7"/>`),
  blueprint: S(`<path d="${BLOB}" fill="#1c4f96"/><path d="M8 9 H30 M8 13 H30 M13 6 V16 M19 6 V16 M25 6 V16" stroke="#eef3f6" stroke-width=".8" opacity=".75" fill="none"/>`),
  pastel: S(`<path d="M3 12 C 4 5 13 3 20 4 C 20 9 20 14 19 18.6 C 11 18.6 2.6 18.6 3 12 Z" fill="#f3b8c6"/><path d="M20 4 C 27 4 35 4 35.4 11 C 35.6 17 27 19 19 18.6 C 20 14 20 9 20 4 Z" fill="#a9d3ee"/><path d="M9 12 C 14 9 24 9 30 12" stroke="#fdf3c8" stroke-width="2.4" stroke-linecap="round" fill="none"/>`),
  dusk: S(`<path d="${BLOB}" fill="#3a3f86"/><path d="M5 14 C 14 17 28 16 35.2 9 C 36 17 27 19 19 18.6 C 12 18.4 6 18 5 14 Z" fill="#23244f"/><circle cx="27" cy="9" r="2.6" fill="#ffb347"/><circle cx="12" cy="10" r="1.2" fill="#ffd27a"/>`),
  kilim: S(`<path d="M3 4 H35 V18 H3 Z" fill="#a11c1c"/><path d="M8 11 L13 6 L18 11 L13 16 Z M20 11 L25 6 L30 11 L25 16 Z" fill="#dfa02b"/><path d="M11 11 L13 9 L15 11 L13 13 Z M23 11 L25 9 L27 11 L25 13 Z" fill="#1f2b6e"/><path d="M3 4 H35 M3 18 H35" stroke="#f2e6c4" stroke-width="1.6"/>`),
};
export const swatch = (style) => SWATCH[style] || '';
