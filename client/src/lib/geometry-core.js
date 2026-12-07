// Lõi hình học thuần (không phụ thuộc React) cho trình vẽ 2D.

export const W = 800;
export const H = 600;
export const UNIT = 40; // 40px = 1 đơn vị trong TikZ
export const SNAP = 20; // bước bắt lưới = 0.5 đơn vị
export const HIT = 12;
const LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const uid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export const fmt = (n) => Number(n.toFixed(2));

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function nextLabel(pts) {
  const used = new Set(pts.map((p) => p.label));
  for (const ch of LABELS) if (!used.has(ch)) return ch;
  return `P${pts.length + 1}`;
}

// Cắt đường thẳng vô hạn a-b theo khung [0,W]x[0,H]; trả về 2 điểm biên.
export function clipLine(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return null;
  const ts = [];
  if (dx !== 0) ts.push((0 - a.x) / dx, (W - a.x) / dx);
  if (dy !== 0) ts.push((0 - a.y) / dy, (H - a.y) / dy);
  const inside = ts
    .map((t) => ({ x: a.x + dx * t, y: a.y + dy * t }))
    .filter((p) => p.x >= -0.5 && p.x <= W + 0.5 && p.y >= -0.5 && p.y <= H + 0.5);
  return inside.length >= 2 ? [inside[0], inside[1]] : null;
}

// Đổi toạ độ pixel -> đơn vị TikZ (trục y lật ngược).
export const tx = (px) => fmt(px / UNIT);
export const ty = (py) => fmt((H - py) / UNIT);

export function toTikZ(pts, els) {
  const byId = Object.fromEntries(pts.map((p) => [p.id, p]));
  const lines = ['\\begin{tikzpicture}[scale=0.5]'];
  for (const p of pts) lines.push(`\\coordinate (${p.label}) at (${tx(p.x)},${ty(p.y)});`);
  for (const el of els) {
    if (el.type === 'segment') {
      lines.push(`\\draw[thick] (${byId[el.a].label})--(${byId[el.b].label});`);
    } else if (el.type === 'line') {
      const seg = clipLine(byId[el.a], byId[el.b]);
      if (seg) lines.push(`\\draw[thick] (${tx(seg[0].x)},${ty(seg[0].y)})--(${tx(seg[1].x)},${ty(seg[1].y)});`);
    } else if (el.type === 'circle') {
      const c = byId[el.center];
      const r = fmt(dist(c, byId[el.through]) / UNIT);
      lines.push(`\\draw[thick] (${c.label}) circle (${r});`);
    } else if (el.type === 'polygon') {
      lines.push(`\\draw[thick] ${el.ids.map((id) => `(${byId[id].label})`).join('--')}--cycle;`);
    }
  }
  for (const p of pts) lines.push(`\\fill (${p.label}) circle (1.5pt) node[below] {$${p.label}$};`);
  lines.push('\\end{tikzpicture}');
  return lines.join('\n');
}

export function svgMarkup(pts, els) {
  const byId = Object.fromEntries(pts.map((p) => [p.id, p]));
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`
  ];
  const stroke = 'stroke="#1e293b" stroke-width="2.5" fill="none"';
  for (const el of els) {
    if (el.type === 'segment') {
      const a = byId[el.a], b = byId[el.b];
      parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" ${stroke}/>`);
    } else if (el.type === 'line') {
      const seg = clipLine(byId[el.a], byId[el.b]);
      if (seg) parts.push(`<line x1="${seg[0].x}" y1="${seg[0].y}" x2="${seg[1].x}" y2="${seg[1].y}" ${stroke}/>`);
    } else if (el.type === 'circle') {
      const c = byId[el.center];
      parts.push(`<circle cx="${c.x}" cy="${c.y}" r="${dist(c, byId[el.through])}" ${stroke}/>`);
    } else if (el.type === 'polygon') {
      const ptsAttr = el.ids.map((id) => `${byId[id].x},${byId[id].y}`).join(' ');
      parts.push(`<polygon points="${ptsAttr}" ${stroke}/>`);
    }
  }
  for (const p of pts) {
    parts.push(`<circle cx="${p.x}" cy="${p.y}" r="4" fill="#1e293b"/>`);
    parts.push(`<text x="${p.x}" y="${p.y + 20}" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-style="italic" fill="#1e293b">${p.label}</text>`);
  }
  parts.push('</svg>');
  return parts.join('');
}
