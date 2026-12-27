// Papéis de parede do Cais: ondas e gradientes gerados aqui (versão clara e escura).
const enc = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

function waves({ sky, layers, glow }) {
  const W = 1600, H = 1000;
  const paths = layers.map(([c1, c2, y, amp, ph], i) => {
    let d = `M0 ${y}`;
    for (let x = 0; x <= W; x += 40) d += ` L${x} ${(y + Math.sin(x / 260 + ph) * amp + Math.sin(x / 97 + ph * 2) * amp * .25).toFixed(1)}`;
    d += ` L${W} ${H} L0 ${H} Z`;
    return `<linearGradient id="l${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><path d="${d}" fill="url(#l${i})"/>`;
  });
  const defs = paths.map((p) => p.match(/<linearGradient.*?<\/linearGradient>/)[0]).join('');
  const shapes = paths.map((p) => p.replace(/<linearGradient.*?<\/linearGradient>/, '')).join('');
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient><radialGradient id="gl" cx="${glow[0]}" cy="${glow[1]}" r="0.6"><stop offset="0" stop-color="${glow[2]}" stop-opacity=".85"/><stop offset="1" stop-color="${glow[2]}" stop-opacity="0"/></radialGradient>${defs}</defs><rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#gl)"/>${shapes}</svg>`);
}

export const WALLPAPERS = [
  { id: 'baia', name: 'Baía',
    light: waves({ sky: ['#9ec5ff', '#f4d6ff'], glow: [0.72, 0.18, '#fff3c4'], layers: [['#6aa5ff', '#8f7bff', 560, 70, 0.4], ['#4c7dff', '#6c4dff', 680, 60, 1.6], ['#3b5bdb', '#5b2bd6', 800, 50, 2.9]] }),
    dark: waves({ sky: ['#0b1030', '#2a1450'], glow: [0.72, 0.15, '#6b5cff'], layers: [['#1d2c7a', '#3b1d7a', 560, 70, 0.4], ['#162065', '#2b1366', 680, 60, 1.6], ['#0e1548', '#1c0c48', 800, 50, 2.9]] }) },
  { id: 'duna', name: 'Duna',
    light: waves({ sky: ['#ffd8a8', '#ffe9d6'], glow: [0.3, 0.2, '#fff6d6'], layers: [['#f4a261', '#e76f51', 600, 80, 1.1], ['#e9845a', '#c8553d', 720, 60, 2.2], ['#b5543c', '#8d3b2e', 840, 40, 0.3]] }),
    dark: waves({ sky: ['#2b1408', '#5a2a14'], glow: [0.3, 0.2, '#ff9a5a'], layers: [['#7a3416', '#5a1f10', 600, 80, 1.1], ['#5e2510', '#40150b', 720, 60, 2.2], ['#3e1608', '#260c05', 840, 40, 0.3]] }) },
  { id: 'lagoa', name: 'Lagoa',
    light: waves({ sky: ['#b8f1e8', '#e2f7ff'], glow: [0.8, 0.25, '#ffffff'], layers: [['#4fd1c5', '#38b2ac', 580, 60, 2.4], ['#2c9faf', '#2b7bb9', 700, 70, 0.9], ['#1f6f8b', '#1a4f80', 830, 45, 1.7]] }),
    dark: waves({ sky: ['#04201f', '#082a3a'], glow: [0.8, 0.2, '#2dd4bf'], layers: [['#0f5550', '#0c4a5c', 580, 60, 2.4], ['#0b3f4f', '#0a2f52', 700, 70, 0.9], ['#082a3a', '#061d33', 830, 45, 1.7]] }) },
  { id: 'aurora', name: 'Aurora',
    light: waves({ sky: ['#c3f0ff', '#f6e7ff'], glow: [0.5, 0.1, '#d7ffe9'], layers: [['#7ee8a6', '#4fc3f7', 520, 90, 0.2], ['#5bd1b5', '#7b6cf6', 680, 70, 1.4], ['#4a6cf7', '#8b3fd9', 820, 40, 2.6]] }),
    dark: waves({ sky: ['#02060f', '#0b1230'], glow: [0.5, 0.12, '#22e3a0'], layers: [['#0f5f4a', '#123d6e', 520, 90, 0.2], ['#0c4a49', '#2a2163', 680, 70, 1.4], ['#0a1d4a', '#2a0d48', 820, 40, 2.6]] }) },
  { id: 'grafite', name: 'Grafite',
    light: 'linear-gradient(160deg, #e9ecf2 0%, #c9cfdb 55%, #aab3c4 100%)',
    dark: 'radial-gradient(120% 90% at 70% 10%, #3a3f4b 0%, #1b1e25 55%, #0d0f13 100%)' },
  { id: 'por-do-sol', name: 'Pôr do sol',
    light: 'linear-gradient(180deg, #ffb8a0 0%, #ff8aa1 40%, #a77bff 100%)',
    dark: 'linear-gradient(180deg, #3a1530 0%, #2a1148 50%, #0d0a28 100%)' },
];
