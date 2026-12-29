/** Small 3D shapes and the sums to place them, written by hand so the app needs no 3D package. */
export type V3 = [number, number, number];
export type Shape = { p: number[]; n: number[]; i: number[] };

export const mix = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (x: number) => Math.min(1, Math.max(0, x));
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
/** Screen colours are stored bent for the eye. Light has to be added up straight. */
export const hex = (s: string): V3 => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2) as V3;
/** Turned around y, then x, then z. */
export function matrix(at: V3, [a, b, c]: V3, s: number | V3 = 1) {
  const [i, j, k] = typeof s === 'number' ? [s, s, s] : s, sx = Math.sin(a), cx = Math.cos(a), sy = Math.sin(b), cy = Math.cos(b), sz = Math.sin(c), cz = Math.cos(c);
  return new Float32Array([(cy * cz + sy * sx * sz) * i, cx * sz * i, (-sy * cz + cy * sx * sz) * i, 0, (-cy * sz + sy * sx * cz) * j, cx * cz * j, (sy * sz + cy * sx * cz) * j, 0, sy * cx * k, -sx * k, cy * cx * k, 0, ...at, 1]);
}
export const turnBy = (m: Float32Array, [x, y, z]: V3, w = 1): V3 => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
export function times(a: Float32Array, b: Float32Array) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }

/* Shapes. Edges are slightly round, because that is what catches the light. */
export function box(w: number, h: number, d: number, r = 0.02): Shape {
  const half: V3 = [w / 2, h / 2, d / 2], q = Math.min(r, ...half) * 0.999, s: Shape = { p: [], n: [], i: [] };
  for (let axis = 0; axis < 3; axis++) for (const side of [1, -1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3, base = s.p.length / 3, cuts = (a: number) => [-half[a], -half[a] + q, half[a] - q, half[a]];
    for (const b of cuts(v)) for (const a of cuts(u)) { const on: V3 = [0, 0, 0]; on[axis] = half[axis] * side; on[u] = a; on[v] = b; const core = on.map((x, i) => Math.min(half[i] - q, Math.max(q - half[i], x))) as V3, n = norm(sub(on, core)); s.p.push(...add(core, mul(n, q))); s.n.push(...n); }
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const a = base + y * 4 + x, b = a + 1, c = a + 4, e = c + 1; s.i.push(...(side > 0 ? [a, b, e, a, e, c] : [a, e, b, a, c, e])); }
  }
  return s;
}
export function spin(line: [number, number][], seg = 20): Shape {
  const s: Shape = { p: [], n: [], i: [] };
  for (let k = 0; k + 1 < line.length; k++) {
    const [r0, y0] = line[k], [r1, y1] = line[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, base = s.p.length / 3;
    for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); s.p.push(r0 * c, y0, r0 * z, r1 * c, y1, r1 * z); s.n.push(nr * c, ny, nr * z, nr * c, ny, nr * z); }
    for (let j = 0; j < seg; j++) { const a = base + j * 2; s.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  return s;
}
export const tube = (r: number, h: number, seg = 20, b = 0.012) => spin([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], seg);
export function ball(r: number, sy = 1, seg = 16): Shape {
  const s: Shape = { p: [], n: [], i: [] }, rows = Math.max(6, seg / 2);
  for (let a = 0; a <= rows; a++) for (let b = 0; b <= seg; b++) { const v = (a / rows) * Math.PI, u = (b / seg) * Math.PI * 2, n: V3 = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]; s.p.push(n[0] * r, n[1] * r * sy, n[2] * r); s.n.push(...norm([n[0], n[1] / sy, n[2]])); if (a < rows && b < seg) { const i = a * (seg + 1) + b, j = i + seg + 1; s.i.push(i, i + 1, j + 1, i, j + 1, j); } }
  return s;
}
export function hoop(R: number, r: number, seg = 32, side = 8): Shape {
  const s: Shape = { p: [], n: [], i: [] };
  for (let a = 0; a <= seg; a++) for (let b = 0; b <= side; b++) { const u = (a / seg) * Math.PI * 2, v = (b / side) * Math.PI * 2, n: V3 = [Math.cos(u) * Math.cos(v), Math.sin(u) * Math.cos(v), Math.sin(v)]; s.p.push(Math.cos(u) * R + n[0] * r, Math.sin(u) * R + n[1] * r, n[2] * r); s.n.push(...n); if (a < seg && b < side) { const i = a * (side + 1) + b, j = i + side + 1; s.i.push(i, j, j + 1, i, j + 1, i + 1); } }
  return s;
}
export const quad = (a: V3, u: V3, v: V3): Shape => { const n = norm(cross(u, v)); return { p: [...a, ...add(a, u), ...add(add(a, u), v), ...add(a, v)], n: [...n, ...n, ...n, ...n], i: [0, 1, 2, 0, 2, 3] }; };
