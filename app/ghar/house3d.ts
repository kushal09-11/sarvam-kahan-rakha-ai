import { add, ball, box, clamp, cross, hex, hoop, matrix, mix, mul, norm, quad, spin, sub, times, tube, turnBy, type Shape, type V3 } from '../shapes';
/**
 * A cutaway Indian house, written directly in WebGL2 so the app needs no 3D package.
 * Each room has one bulb. Its light and its soft shadows are worked out for every pixel from a short list of boxes, so when a bulb swings the shadows swing with it.
 * Everything here is decoration. The words and buttons are ordinary page elements placed over it.
 */
type Group = { p: number[]; n: number[]; c: number[]; i: number[]; vao?: WebGLVertexArrayObject; count: number; room: number; at: V3; turn: V3; size: number; hide?: boolean };
/** The rooms, bottom to top. The numbers are used by ghar.tsx too. */
export const STORE = 0, DOOR = 1, KITCHEN = 2, HALL = 3, BEDROOM = 4, STUDY = 5, TERRACE = 6, ALL = -1;
export type Rect = { x: number; y: number; w: number; h: number };
export type Want = {
  /** Which room the camera is in, or ALL. */ room: number; /** The part of the window the picture should fill. */ rect: Rect;
  /** 0 is evening with the bulbs on, 1 is a power cut. */ dark: number; /** The firefly looks through the rooms one after another. */ seek: boolean;
  /** Rooms with their bulb on. null means all of them. */ lit: number[] | null; /** Lamps burning on the terrace, 0 to 10. */ score: number;
  /** The steel almirah: 0 shut, 1 open, 2 rattling. */ almirah: number; /** How far the front door stands open, 0 to 1. */ door: number; /** Which thing glows: torch, medicines, scissors, charger, drill, file, almirah or calendar. */ show: string;
};
export type House = { want: (w: Partial<Want>) => void; fly: (x: number, y: number, on: number) => void; wake: () => void; stop: () => void };
export type Frame = { rooms: Rect[]; /** Where the glowing thing is, in window pixels. */ mark: { x: number; y: number } | null; seek: { x: number; y: number } | null };

const MAX = 14;
const VERT = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uModel, uView; out vec3 vP, vN; out vec4 vC;
void main(){ vec4 w = uModel * vec4(aP, 1.); vP = w.xyz; vN = mat3(uModel) * aN; vC = aC; gl_Position = uView * w; }`;
const FRAG = `#version 300 es
precision highp float; in vec3 vP, vN; in vec4 vC; out vec4 o;
uniform vec3 uEye, uLo, uHi, uLamp, uFly, uSky, uWarm; uniform vec3 uBack; uniform vec4 uMelt; uniform float uPower, uFlyOn, uInside, uDark, uGlow; uniform int uCount; uniform vec3 uMid[${MAX}], uHalf[${MAX}];
float sd(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
/* How much of the bulb a point can see past the furniture. A near miss counts as half, which gives soft edges. */
float seen(vec3 p, vec3 to, float far){
  float s = 1.; vec3 m = 1. / (to + vec3(1e-5));
  for (int i = 0; i < uCount; i++) { vec3 n = m * (p - uMid[i]), k = abs(m) * uHalf[i], a = -n - k, b = -n + k; float tn = max(max(a.x, a.y), a.z), tf = min(min(b.x, b.y), b.z);
    if (tf > .03 && tn < far) { float soft = .05 + max(tn, 0.) * .16; s *= 1. - smoothstep(-soft * .35, soft, tf - max(tn, .0)) * smoothstep(-.02, .06, tn + .02); } }
  return s;
}
float corner(vec3 p, vec3 n){
  float a = 1.;
  for (int k = 1; k <= 2; k++) { float h = .16 * float(k); vec3 q = p + n * h; float d = h; if (uInside > .5) { vec3 e = min(q - uLo, uHi - q); d = min(d, min(e.x, min(e.y, q.z - uLo.z))); }
    for (int i = 0; i < uCount; i++) d = min(d, sd(q - uMid[i], uHalf[i])); a -= clamp((h - d) / h, 0., 1.) * (k == 1 ? .34 : .26); }
  return max(a, 0.);
}
void main(){
  vec3 n = normalize(vN), v = normalize(uEye - vP); if (dot(n, v) < 0.) n = -n; float shine = min(vC.a, 1.), glow = max(vC.a - 1., 0.); vec3 base = vC.rgb;
  float ao = corner(vP, n); vec3 to = uLamp - vP; float far = length(to); vec3 l = to / far;
  float d = clamp(dot(n, l) * .85 + .15, 0., 1.), fall = 1. / (1. + far * far * .62), lit = uPower > .01 && d > 0. ? d * fall * seen(vP + n * .015, l, far - .12) * uPower : 0.;
  vec3 warm = uWarm * lit * 5.2; float bounce = uPower * fall * .55 * ao;
  vec3 cool = uSky * (.5 + .3 * n.y + .32 * max(n.z, 0.)) * ao; vec3 c = base * (cool + warm + uWarm * bounce);
  vec3 h = normalize(l + v); c += uWarm * pow(max(dot(n, h), 0.), mix(10., 90., shine)) * lit * shine * 5.; c += uSky * pow(1. - max(dot(n, v), 0.), 4.) * shine * .7 * ao;
  vec3 tf = uFly - vP; float fd = dot(tf, tf); c += base * vec3(.95, 1., .42) * uFlyOn * (max(dot(n, normalize(tf)), 0.) * .8 + .2) * 1.5 / (1. + fd * 2.4);
  c += base * (glow * mix(.1, 1.6, min(uPower, 1.))) + base * uGlow; c = 1. - exp(-c * 1.18); float gone = max(smoothstep(uMelt.x, uMelt.y, gl_FragCoord.x), smoothstep(uMelt.z, uMelt.w, -gl_FragCoord.y));
  o = vec4(pow(mix(c, uBack, gone), vec3(1. / 2.2)), 1.);
}`;
const HALO_V = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uView; uniform vec3 uAt, uX, uY; uniform float uSize; out vec2 vUV; void main(){ vUV = aP.xy; gl_Position = uView * vec4(uAt + (uX * aP.x + uY * aP.y) * uSize, 1.); }`;
const HALO_F = `#version 300 es
precision highp float; in vec2 vUV; uniform vec4 uTint, uMelt; uniform float uRing; out vec4 o;
void main(){ float r = length(vUV); if (uRing < .5) { float g = exp(-r * r * 7.) * (1. - smoothstep(.8, 1., r)); g *= 1. - max(smoothstep(uMelt.x, uMelt.y, gl_FragCoord.x), smoothstep(uMelt.z, uMelt.w, -gl_FragCoord.y)); o = vec4(uTint.rgb * g * uTint.a, 0.); return; }
  float edge = 1. - smoothstep(.05, .075, abs(r - .7)), core = 1. - smoothstep(.028, .05, abs(r - .7)), air = exp(-pow((r - .7) * 5., 2.)) * .3; o = vec4(mix(vec3(.06, .07, .2) * edge, uTint.rgb, core) + uTint.rgb * air, edge) * uTint.a; }`;

const W = 3.4, H = 2.5, D = 2.5, WALL = 0.16, FLOOR = H + WALL, X = W / 2 + WALL / 2, TOP = FLOOR * 3;
const ROOMS: { x: number; y: number; wall: string; low: string; tile: [string, string] }[] = [
  { x: -X, y: 0, wall: '#FFBE94', low: '#C75F3C', tile: ['#B98D74', '#A87C64'] }, { x: X, y: 0, wall: '#CDBBF2', low: '#5F4BA0', tile: ['#D8CDE8', '#8D7FB5'] },
  { x: -X, y: FLOOR, wall: '#C4E6BB', low: '#2F8A6B', tile: ['#F1F4E6', '#7FB59B'] }, { x: X, y: FLOOR, wall: '#FFE09A', low: '#D98B1F', tile: ['#F3E3C4', '#CF9A5C'] },
  { x: -X, y: FLOOR * 2, wall: '#FBB3C2', low: '#C23C67', tile: ['#E9C7C4', '#D3A5A6'] }, { x: X, y: FLOOR * 2, wall: '#A5E3E4', low: '#1C7F93', tile: ['#CFE3E0', '#9CC4C6'] }, { x: 0, y: TOP, wall: '#F3F5FF', low: '#8F9FD0', tile: ['#D9B79B', '#CBA588'] }];

/** Returns null when the browser has no WebGL2. still: no movement of its own. */
export function start(canvas: HTMLCanvasElement, still: boolean, lost: () => void, onFrame: (f: Frame) => void): House | null {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }); if (!gl) return null;
  const program = (v: string, f: string) => {
    const p = gl.createProgram()!; for (const [kind, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u: Record<string, WebGLUniformLocation | null> = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i)!; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); } return { p, u };
  };
  const main = program(VERT, FRAG), halo = program(HALO_V, HALO_F); if (!main || !halo) return null;

  /* Building. Everything that never moves in a room is one piece, so the whole house is about forty draws. */
  const groups: Group[] = [], solids: { mid: number[]; half: number[]; n: number }[] = ROOMS.map(() => ({ mid: [], half: [], n: 0 }));
  const group = (room: number, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): Group => { const g: Group = { p: [], n: [], c: [], i: [], count: 0, room, at, turn, size: 1 }; groups.push(g); return g; };
  const put = (g: Group, s: Shape, color: string, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], shine = 0.12, glow = 0) => {
    const m = matrix(at, turn), base = g.p.length / 3, c = hex(color); for (let k = 0; k < s.p.length; k += 3) { g.p.push(...turnBy(m, [s.p[k], s.p[k + 1], s.p[k + 2]])); g.n.push(...turnBy(m, [s.n[k], s.n[k + 1], s.n[k + 2]], 0)); g.c.push(...c, glow ? 1 + glow : shine); } for (const k of s.i) g.i.push(base + k);
  };
  const shell = group(7), fixed = ROOMS.map((_, k) => group(k)), local = (r: number, [x, y, z]: V3): V3 => [ROOMS[r].x + x, ROOMS[r].y + y, z];
  /** A box standing in a room. Big ones also cast a shadow. */
  const b = (r: number, x: number, y: number, z: number, w: number, h: number, d: number, color: string, o: { r?: number; shine?: number; solid?: boolean; turn?: V3; glow?: number } = {}) => {
    put(fixed[r], box(w, h, d, o.r ?? 0.025), color, local(r, [x, y, z]), o.turn, o.shine, o.glow); const s = solids[r]; if (o.solid && s.n < MAX) { s.mid.push(...local(r, [x, y, z])); s.half.push(w / 2, h / 2, d / 2); s.n++; }
  };
  const s = (r: number, shape: Shape, x: number, y: number, z: number, color: string, turn: V3 = [0, 0, 0], shine = 0.2, glow = 0) => put(fixed[r], shape, color, local(r, [x, y, z]), turn, shine, glow);
  /** A piece that can move, standing in a room. */
  const loose = (r: number, x: number, y: number, z: number, turn: V3 = [0, 0, 0]) => group(r, local(r, [x, y, z]), turn);
  const INK = '#232B52', CHALK = '#F7F4EC', STEEL = '#C3CCD6', BRASS = '#E3A62B', RED = '#D8392B', WOOD = '#8A5636', WOOD2 = '#A86F45';

  ROOMS.forEach((R, r) => {
    if (r === TERRACE) return; const g = fixed[r], e0 = 0.014, x0 = R.x - W / 2 + e0, y0 = R.y + e0, z0 = -D / 2 + e0, dado = 0.92, W1 = W - 2 * e0, H1 = H - 2 * e0;
    // Two-tone oil paint: a darker band below, limewash above.
    put(g, quad([x0, y0, z0], [W1, 0, 0], [0, dado, 0]), R.low); put(g, quad([x0, y0 + dado, z0], [W1, 0, 0], [0, H1 - dado, 0]), R.wall); put(g, box(W1, 0.035, 0.03, 0.01), CHALK, [R.x, y0 + dado, z0 + 0.01]);
    for (const e of [0, 1]) { const x = x0 + e * W1, u: V3 = e ? [0, 0, -D] : [0, 0, D], a: V3 = [x, y0, e ? D / 2 : z0]; put(g, quad(a, u, [0, dado, 0]), R.low); put(g, quad(add(a, [0, dado, 0]), u, [0, H1 - dado, 0]), R.wall); }
    put(g, quad([x0, y0 + H1, z0], [W1, 0, 0], [0, 0, D]), CHALK); const nx = 8, nz = 6; for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) put(g, quad([x0 + (a * W1) / nx, y0, z0 + ((c + 1) * D) / nz], [W1 / nx, 0, 0], [0, 0, -D / nz]), R.tile[(a + c) % 2], undefined, undefined, 0.35);
  });
  for (const x of [-W - WALL, 0, W + WALL]) put(shell, box(WALL, TOP, D + 0.06, 0.012), CHALK, [x, TOP / 2 - WALL / 2, 0]);
  for (let k = 0; k <= 3; k++) put(shell, box(2 * W + 3 * WALL + 0.02, WALL, D + 0.1, 0.012), CHALK, [0, k * FLOOR - WALL / 2, 0.02]);
  put(shell, box(2 * W + 1.5, 0.3, D + 1.5, 0.03), '#B9A7C9', [0, -0.31, 0.3]); put(shell, box(2 * W + 4.4, 0.16, D + 3.4, 0.05), '#5B6FB5', [0, -0.53, 0.5]);
  put(shell, box(1.5, 0.12, 0.5, 0.02), CHALK, [X + 0.5, -0.12, D / 2 + 0.3]);
  // A neem tree beside the house.
  put(shell, spin([[0.2, 0], [0.13, 1.2], [0.1, 2.6]], 12), '#6B4A3A', [-4.75, -0.45, -0.3]); for (const [x, y, z, r] of [[-4.8, 2.7, -0.3, 0.75], [-4.35, 3.1, 0, 0.55], [-5.2, 3.2, -0.5, 0.6], [-4.75, 3.7, -0.2, 0.62], [-4.5, 2.4, 0.3, 0.4]]) put(shell, ball(r, 0.85, 14), y > 3 ? '#4E9A6B' : '#3B8260', [x, y, z]);

  /* Kitchen: two shelves, a counter, the stove. */
  b(KITCHEN, 0.42, 0.44, -0.92, 2.4, 0.88, 0.6, '#F2EFE4', { solid: true }); b(KITCHEN, 0.42, 0.9, -0.9, 2.46, 0.06, 0.68, '#3C4663', { shine: 0.7 }); for (const x of [-0.35, 0.42, 1.19]) { b(KITCHEN, x, 0.43, -0.61, 0.7, 0.74, 0.03, '#E6E2D3'); b(KITCHEN, x + 0.24, 0.55, -0.58, 0.03, 0.18, 0.03, BRASS, { shine: 0.8 }); }
  b(KITCHEN, -1.28, 0.86, -0.82, 0.66, 1.72, 0.72, '#E9574A', { r: 0.09, shine: 0.6, solid: true }); b(KITCHEN, -1.28, 1.2, -0.455, 0.6, 0.015, 0.02, '#B53A30'); b(KITCHEN, -1.03, 1.36, -0.43, 0.035, 0.22, 0.04, STEEL, { shine: 0.9 }); b(KITCHEN, -1.03, 0.98, -0.43, 0.035, 0.26, 0.04, STEEL, { shine: 0.9 });
  for (const y of [1.42, 1.9]) b(KITCHEN, 0.42, y, -1.05, 2.1, 0.05, 0.36, WOOD2, { solid: true });
  [['#E07A2F', 0.27], ['#F2C230', 0.23], ['#6BAA3F', 0.27], ['#C93B32', 0.21]].forEach(([c, h], k) => { const x = 0.32 + k * 0.29; s(KITCHEN, tube(0.095, h as number), x, 1.925 + (h as number) / 2, -1.04, c as string, undefined, 0.6); s(KITCHEN, tube(0.1, 0.05), x, 1.945 + (h as number), -1.04, CHALK); });
  s(KITCHEN, spin([[0, 0], [0.17, 0], [0.19, 0.05], [0.19, 0.2], [0.15, 0.27], [0, 0.29]]), 0.95, 1.445, -1.02, STEEL, undefined, 1); s(KITCHEN, tube(0.035, 0.07), 0.95, 1.76, -1.02, INK); for (const [x, h] of [[-0.45, 0.24], [-0.24, 0.19]]) s(KITCHEN, tube(0.08, h), x, 1.445 + h / 2, -1.02, STEEL, undefined, 1);
  b(KITCHEN, 0.85, 0.965, -0.86, 0.72, 0.07, 0.42, STEEL, { shine: 0.9 }); s(KITCHEN, spin([[0, 0], [0.16, 0], [0.18, 0.06], [0.18, 0.2], [0.2, 0.21]]), 0.68, 1.02, -0.86, STEEL, undefined, 1); s(KITCHEN, tube(0.16, 0.03), 1.04, 1.02, -0.86, INK); b(KITCHEN, -0.3, 1.02, -0.85, 0.42, 0.04, 0.28, WOOD2); s(KITCHEN, ball(0.07), -0.36, 1.1, -0.85, '#D8392B', undefined, 0.5); s(KITCHEN, ball(0.06), -0.23, 1.09, -0.8, '#E9A23B', undefined, 0.5);
  /* Hall: sofa, old telephone, family photo with a garland. */
  b(HALL, -0.55, 0.22, -0.55, 1.7, 0.26, 0.72, '#2D7D7A', { r: 0.08, solid: true }); b(HALL, -0.55, 0.52, -0.86, 1.7, 0.5, 0.2, '#2D7D7A', { r: 0.09, solid: true }); for (const x of [-1.38, 0.28]) b(HALL, x, 0.36, -0.55, 0.18, 0.42, 0.74, '#256664', { r: 0.07 }); for (const [x, c] of [[-0.95, '#F2C230'], [-0.15, '#E9574A']] as const) b(HALL, x, 0.5, -0.72, 0.36, 0.34, 0.13, c, { r: 0.06, turn: [-0.25, 0, 0.12] });
  b(HALL, 1.12, 0.36, -0.72, 0.72, 0.72, 0.5, WOOD, { solid: true }); b(HALL, 1.12, 0.74, -0.72, 0.8, 0.05, 0.58, WOOD2, { shine: 0.5 }); b(HALL, 1.12, 0.3, -0.46, 0.6, 0.26, 0.02, WOOD2); s(HALL, ball(0.03), 1.12, 0.3, -0.43, BRASS, undefined, 0.8);
  b(HALL, 1.12, 0.83, -0.72, 0.38, 0.13, 0.3, '#B5302A', { r: 0.05, shine: 0.7 }); s(HALL, tube(0.085, 0.03), 1.12, 0.905, -0.64, CHALK, [0.5, 0, 0], 0.5);
  b(HALL, -0.55, 1.62, -1.22, 0.78, 0.6, 0.05, BRASS, { shine: 0.7 }); b(HALL, -0.55, 1.62, -1.19, 0.66, 0.48, 0.03, '#BFD8E8'); for (const [x, c] of [[-0.7, '#A5613C'], [-0.42, '#8A4E30']] as const) { s(HALL, ball(0.075), x, 1.68, -1.17, c); b(HALL, x, 1.5, -1.17, 0.2, 0.2, 0.02, x < -0.5 ? '#D8392B' : '#3D5AA8', { r: 0.06 }); }
  for (let k = 0; k <= 12; k++) { const a = k / 12; s(HALL, ball(0.042, 1, 8), -0.95 + a * 0.8, 1.93 - Math.sin(a * Math.PI) * 0.24, -1.14, k % 2 ? '#F39A1E' : '#F7C02B'); }
  b(HALL, -0.4, 0.012, 0.35, 2.0, 0.02, 0.95, '#B5304E', { r: 0.008 }); b(HALL, -0.4, 0.02, 0.35, 1.7, 0.02, 0.7, '#F2C230', { r: 0.008 }); b(HALL, -0.4, 0.028, 0.35, 1.5, 0.02, 0.52, '#B5304E', { r: 0.008 }); s(HALL, spin([[0, 0], [0.13, 0], [0.17, 0.26], [0, 0.26]]), 1.36, 0, 0.55, '#C75F3C'); for (let k = 0; k < 7; k++) s(HALL, ball(0.1, 2.2, 8), 1.36 + Math.cos(k * 0.9) * 0.13, 0.52 + (k % 3) * 0.08, 0.55 + Math.sin(k * 0.9) * 0.13, k % 2 ? '#3B8260' : '#4E9A6B', [Math.sin(k) * 0.5, 0, Math.cos(k * 0.9) * -0.5]);
  /* Bedroom: someone asleep, and the steel almirah that keeps what is private. */
  b(BEDROOM, -0.62, 0.24, -0.35, 1.84, 0.16, 1.2, WOOD, { solid: true }); b(BEDROOM, -1.52, 0.5, -0.35, 0.08, 0.8, 1.24, WOOD2); for (const x of [-1.48, 0.24]) for (const z of [-0.88, 0.18]) b(BEDROOM, x, 0.1, z, 0.09, 0.2, 0.09, WOOD); b(BEDROOM, -0.62, 0.4, -0.35, 1.76, 0.18, 1.14, CHALK, { r: 0.07 }); b(BEDROOM, -1.22, 0.54, -0.35, 0.4, 0.14, 0.66, '#FFFFFF', { r: 0.06 }); s(BEDROOM, ball(0.13), -1.16, 0.7, -0.35, '#9A5B3A'); s(BEDROOM, ball(0.137, 0.9), -1.2, 0.73, -0.37, '#2B2430');
  b(BEDROOM, 0.98, 1.0, -0.86, 1.1, 1.9, 0.05, '#6E8FA8'); for (const x of [0.43, 1.53]) b(BEDROOM, x, 1.0, -0.86, 0.05, 1.9, 0.62, '#7FA2BC', { shine: 0.6 }); b(BEDROOM, 0.98, 1.95, -0.86, 1.16, 0.05, 0.66, '#5D7F99', { shine: 0.6 }); b(BEDROOM, 0.98, 0.07, -0.86, 1.16, 0.08, 0.66, '#5D7F99'); for (const y of [0.62, 1.1, 1.52]) b(BEDROOM, 0.98, y, -0.88, 1.08, 0.03, 0.54, '#8FB0C8');
  { const o = solids[BEDROOM]; o.mid.push(...local(BEDROOM, [0.98, 1, -0.9])); o.half.push(0.55, 0.96, 0.24); o.n++; }
  for (const [x, c] of [[0.6, '#C23C67'], [0.84, '#F2C230'], [0.96, '#2F8A6B']] as const) b(BEDROOM, x, 1.73, -0.86, 0.09, 0.36, 0.36, c); for (const [y, c] of [[0.7, '#F2C230'], [0.8, '#E9574A'], [0.9, '#FFFFFF']] as const) b(BEDROOM, 0.92, y, -0.86, 0.6, 0.09, 0.42, c, { r: 0.04 });
  b(BEDROOM, -0.62, 1.55, -1.23, 0.98, 0.86, 0.04, CHALK); b(BEDROOM, -0.62, 1.55, -1.21, 0.86, 0.74, 0.03, '#2A3E86', { glow: 0.12 }); b(BEDROOM, -0.62, 1.55, -1.19, 0.04, 0.74, 0.03, CHALK); for (const x of [-1.12, -0.12]) b(BEDROOM, x, 1.52, -1.14, 0.26, 1.02, 0.06, '#E9574A', { r: 0.03 });
  /* Study: a desk with two drawers, and the calendar. */
  b(STUDY, 0.45, 0.76, -0.72, 1.7, 0.06, 0.74, WOOD2, { shine: 0.5, solid: true }); b(STUDY, 1.02, 0.37, -0.74, 0.5, 0.72, 0.66, WOOD, { solid: true }); for (const x of [-0.34]) for (const z of [-1.02, -0.42]) b(STUDY, x, 0.37, z, 0.06, 0.74, 0.06, WOOD); b(STUDY, 1.02, 0.55, -0.4, 0.42, 0.24, 0.02, WOOD2); s(STUDY, ball(0.026), 1.02, 0.55, -0.375, BRASS, undefined, 0.8);
  b(STUDY, 0.12, 0.42, 0.12, 0.5, 0.06, 0.46, '#E9574A', { r: 0.03, solid: true }); b(STUDY, 0.12, 0.78, 0.33, 0.5, 0.5, 0.05, '#E9574A', { r: 0.04 }); for (const x of [-0.09, 0.33]) for (const z of [-0.07, 0.32]) b(STUDY, x, 0.2, z, 0.045, 0.4, 0.045, INK); b(STUDY, 0.3, 0.8, -0.66, 0.36, 0.02, 0.28, '#FFFFFF', { turn: [0, 0.2, 0], r: 0.004 });
  for (let k = 0; k < 5; k++) b(STUDY, 0.72 + k * 0.085, 0.93, -0.92, 0.07, 0.28 - (k % 3) * 0.03, 0.2, ['#C23C67', '#2E5EA8', '#F2C230', '#2F8A6B', '#6B4AA0'][k], { r: 0.01 }); s(STUDY, tube(0.09, 0.02), -0.16, 0.8, -0.85, INK); b(STUDY, -0.16, 0.98, -0.85, 0.02, 0.36, 0.02, INK, { turn: [0, 0, 0.15] }); s(STUDY, spin([[0.04, 0.08], [0.13, -0.06]]), -0.12, 1.17, -0.82, '#F2C230', [0, 0, -0.5], 0.4);
  b(STUDY, 0.9, 1.6, -1.12, 1.1, 0.05, 0.28, WOOD2, { solid: true }); for (let k = 0; k < 7; k++) b(STUDY, 0.5 + k * 0.1, 1.78, -1.12, 0.08, 0.3 - (k % 4) * 0.025, 0.2, ['#E9574A', '#F7F4EC', '#1C7F93', '#F2C230', '#C23C67', '#3D5AA8', '#2F8A6B'][k], { r: 0.01 }); s(STUDY, ball(0.13), 1.33, 1.77, -1.1, '#3D7FC0', undefined, 0.6);
  /* Store room: trunks, suitcase, ladder. */
  b(STORE, -1.05, 0.25, -0.75, 1.0, 0.5, 0.66, '#3E6E8E', { r: 0.03, shine: 0.6, solid: true }); b(STORE, -1.05, 0.7, -0.78, 0.86, 0.38, 0.56, '#B5302A', { r: 0.03, shine: 0.5, solid: true }); for (const x of [-1.35, -0.75]) { b(STORE, x, 0.27, -0.41, 0.09, 0.14, 0.03, BRASS, { shine: 0.9 }); b(STORE, x + 0.06, 0.72, -0.49, 0.08, 0.1, 0.03, BRASS, { shine: 0.9 }); }
  b(STORE, 0.02, 0.33, -0.85, 0.62, 0.66, 0.5, '#C99B66', { r: 0.012, solid: true }); b(STORE, 0.02, 0.33, -0.59, 0.1, 0.66, 0.015, '#E8D3A8', { r: 0.004 }); b(STORE, 0.0, 0.85, -0.87, 0.5, 0.38, 0.42, '#D6AC78', { r: 0.012, solid: true, turn: [0, 0.18, 0] }); b(STORE, 0.78, 0.36, -0.72, 0.56, 0.72, 0.24, '#2F8A6B', { r: 0.07, shine: 0.4, solid: true }); b(STORE, 0.78, 0.78, -0.72, 0.2, 0.07, 0.05, INK);
  for (const x of [1.18, 1.5]) b(STORE, x, 1.0, -0.98, 0.05, 2.05, 0.05, '#E9A23B', { turn: [-0.12, 0, 0] }); for (let k = 0; k < 6; k++) b(STORE, 1.34, 0.3 + k * 0.3, -0.9 - k * 0.036, 0.32, 0.04, 0.05, '#E9A23B'); b(STORE, -0.5, 1.62, -1.08, 2.1, 0.05, 0.34, WOOD2, { solid: true }); for (const [x, w, h, c] of [[-1.3, 0.36, 0.26, '#F2C230'], [-0.88, 0.3, 0.34, '#3D5AA8'], [-0.45, 0.4, 0.22, '#C99B66'], [0.02, 0.32, 0.3, '#E9574A']] as const) b(STORE, x, 1.645 + h / 2, -1.08, w, h, 0.26, c, { r: 0.012 });
  s(STORE, tube(0.018, 1.3, 8, 0.004), 0.38, 0.72, -1.1, WOOD2, [0, 0, 0.12]); s(STORE, spin([[0.03, 0.12], [0.13, -0.2], [0, -0.2]], 10), 0.47, 0.2, -1.08, '#E3C27A', [0, 0, 0.12]);
  /* Front door: what goes out, and what comes back. */
  b(DOOR, 0.35, 1.02, -1.23, 1.16, 2.1, 0.06, CHALK); b(DOOR, 0.35, 1.0, -1.2, 0.96, 1.98, 0.03, '#141C46', { glow: 0.02 }); for (let k = 0; k <= 10; k++) { const a = k / 10; s(DOOR, ball(0.045, 1, 8), -0.25 + a * 1.2, 2.16 - Math.abs(Math.sin(a * Math.PI * 3)) * 0.1, -1.12, k % 2 ? '#F39A1E' : '#F7C02B'); if (k % 2) b(DOOR, -0.25 + a * 1.2, 2.0, -1.13, 0.08, 0.14, 0.015, '#3B8260', { r: 0.007 }); }
  b(DOOR, 0.35, 0.015, -0.62, 1.0, 0.03, 0.52, '#8A5636', { r: 0.012 }); b(DOOR, 0.35, 0.025, -0.62, 0.8, 0.03, 0.34, '#B5302A', { r: 0.012 }); b(DOOR, 1.28, 1.45, -1.2, 0.4, 0.24, 0.04, BRASS, { shine: 0.9 }); b(DOOR, 1.28, 1.1, -1.18, 0.3, 0.26, 0.1, RED, { r: 0.02, shine: 0.4 });
  for (const [x, z, c] of [[1.14, -0.72, '#3D5AA8'], [1.32, -0.72, '#3D5AA8'], [1.12, -0.32, '#E9574A'], [1.28, -0.3, '#E9574A']] as const) b(DOOR, x, 0.05, z, 0.12, 0.09, 0.3, c, { r: 0.04 });
  // The bicycle against the wall.
  for (const x of [-1.32, -0.62]) { s(DOOR, hoop(0.3, 0.022), x, 0.33, -0.86, INK); for (let k = 0; k < 4; k++) b(DOOR, x, 0.33, -0.86, 0.58, 0.008, 0.008, STEEL, { turn: [0, 0, (k * Math.PI) / 4], r: 0.003 }); }
  const bar = (x0: number, y0: number, x1: number, y1: number, c = RED) => b(DOOR, (x0 + x1) / 2, (y0 + y1) / 2, -0.86, Math.hypot(x1 - x0, y1 - y0), 0.035, 0.035, c, { turn: [0, 0, Math.atan2(y1 - y0, x1 - x0)], r: 0.015, shine: 0.6 }); bar(-1.32, 0.33, -1.12, 0.7); bar(-1.12, 0.7, -0.74, 0.72); bar(-1.12, 0.62, -0.98, 0.33); bar(-0.98, 0.33, -0.74, 0.68); bar(-1.32, 0.33, -0.98, 0.33); bar(-0.62, 0.33, -0.76, 0.84); bar(-0.88, 0.86, -0.68, 0.86, INK); b(DOOR, -1.13, 0.75, -0.86, 0.2, 0.05, 0.1, INK, { r: 0.02 });
  /* Terrace: water tank, washing line, tulsi, and ten lamps along the edge. */
  put(fixed[TERRACE], quad([-W - WALL, TOP - 0.001, D / 2], [2 * (W + WALL), 0, 0], [0, 0, -D]), '#D9A07E'); b(TERRACE, 0, 0.22, -D / 2 + 0.05, 2 * W + 3 * WALL, 0.44, 0.1, CHALK, { solid: true }); for (const x of [-W - WALL, W + WALL]) b(TERRACE, x, 0.22, 0, 0.12, 0.44, D, CHALK); b(TERRACE, 0, 0.1, D / 2 - 0.05, 2 * W + 3 * WALL, 0.2, 0.14, CHALK);
  for (const y of [0.25, 0.55, 0.85]) s(TERRACE, tube(0.5, 0.3, 28, 0.05), -2.55, y, -0.5, '#2A3158', undefined, 0.4); s(TERRACE, spin([[0.48, 0], [0.2, 0.16], [0.2, 0.22], [0, 0.22]], 28), -2.55, 1.0, -0.5, '#2A3158', undefined, 0.4); { const o = solids[TERRACE]; o.mid.push(-2.55, TOP + 0.55, -0.5); o.half.push(0.42, 0.55, 0.42); o.n++; }
  b(TERRACE, 2.75, 0.2, -0.45, 0.5, 0.4, 0.5, '#F39A1E', { solid: true }); b(TERRACE, 2.75, 0.42, -0.45, 0.6, 0.06, 0.6, CHALK); for (let k = 0; k < 9; k++) s(TERRACE, ball(0.09, 1.3, 8), 2.75 + Math.cos(k * 1.7) * 0.15, 0.58 + (k % 3) * 0.12, -0.45 + Math.sin(k * 1.7) * 0.15, k % 2 ? '#3B8260' : '#5BAA6E'); for (const x of [-1.5, 1.7]) b(TERRACE, x, 0.7, -0.5, 0.05, 1.4, 0.05, WOOD); b(TERRACE, 0.1, 1.34, -0.5, 3.2, 0.012, 0.012, CHALK, { r: 0.004 });

  /* What moves. */
  const bulbs = ROOMS.map((R, r) => { const g = group(r, [R.x + (r === KITCHEN ? -0.85 : r === BEDROOM ? -0.1 : 0), R.y + H, 0.15]); if (r === TERRACE) { g.hide = true; return g; } put(g, tube(0.008, 0.5, 6, 0.002), INK, [0, -0.25, 0]); put(g, tube(0.035, 0.08, 12), INK, [0, -0.5, 0]); put(g, ball(0.075, 1.15), '#FFE7A8', [0, -0.6, 0], undefined, 0, 2.6); return g; });
  const steel = [-1, 1].map((side) => { const g = loose(BEDROOM, 0.98 + side * 0.56, 1.0, -0.54); put(g, box(0.54, 1.82, 0.04, 0.015), '#8DB0CA', [-side * 0.275, 0, 0], undefined, 0.7); put(g, box(0.4, 1.3, 0.02, 0.008), '#7FA2BC', [-side * 0.275, -0.12, 0.022], undefined, 0.6); for (let k = 0; k < 3; k++) put(g, box(0.28, 0.018, 0.012, 0.004), '#5D7F99', [-side * 0.275, 0.68 + k * 0.05, 0.024]); return g; });
  const wheel = loose(BEDROOM, 1.04, 1.0, -0.47); put(wheel, hoop(0.075, 0.013, 24), BRASS, undefined, undefined, 0.9); for (let k = 0; k < 2; k++) put(wheel, box(0.15, 0.016, 0.014, 0.006), BRASS, undefined, [0, 0, (k * Math.PI) / 2], 0.9);
  const blue = loose(BEDROOM, 0.72, 1.73, -0.86); put(blue, box(0.09, 0.36, 0.36, 0.01), '#2E6FD8', undefined, undefined, 0.3); put(blue, box(0.055, 0.12, 0.01, 0.004), '#FFFFFF', [0, -0.04, 0.181]);
  const blanket = loose(BEDROOM, -0.42, 0.5, -0.35); put(blanket, box(1.32, 0.2, 1.18, 0.1), '#3D5AA8'); put(blanket, ball(0.32, 0.62), '#3D5AA8', [-0.12, 0.06, 0]); for (const x of [-0.45, -0.1, 0.25, 0.55]) put(blanket, box(0.08, 0.206, 1.19, 0.09), '#F2C230', [x, 0, 0]);
  const gate = loose(DOOR, -0.13, 1.0, -1.17); put(gate, box(0.95, 1.96, 0.05, 0.015), '#C75F3C', [0.475, 0, 0.02], undefined, 0.35); for (const y of [0.5, -0.4]) put(gate, box(0.66, 0.68, 0.03, 0.012), '#A84A2C', [0.475, y, 0.04]); put(gate, ball(0.04), BRASS, [0.86, 0, 0.08], undefined, 0.9);
  const drill = loose(DOOR, -0.2, 0.3, 0.3); put(drill, tube(0.075, 0.3, 16, 0.02), '#F39A1E', [0, 0.1, 0], [0, 0, Math.PI / 2], 0.5); put(drill, spin([[0, -0.06], [0.06, -0.06], [0.035, 0.06], [0, 0.06]], 14), INK, [-0.2, 0.1, 0], [0, 0, Math.PI / 2], 0.6); put(drill, tube(0.011, 0.18, 8, 0.003), STEEL, [-0.34, 0.1, 0], [0, 0, Math.PI / 2], 0.9); put(drill, box(0.09, 0.24, 0.1, 0.03), INK, [0.07, -0.05, 0], [0, 0, 0.14]); put(drill, box(0.2, 0.08, 0.14, 0.025), '#F39A1E', [0.08, -0.18, 0], undefined, 0.4);
  const cal = loose(STUDY, -0.72, 1.95, -1.2); put(cal, box(0.7, 0.82, 0.03, 0.008), '#FFFFFF', [0, -0.41, 0]); put(cal, box(0.7, 0.18, 0.035, 0.008), RED, [0, -0.09, 0.002], undefined, 0.3); for (let k = 0; k < 20; k++) put(cal, box(0.075, 0.075, 0.01, 0.004), k === 13 ? RED : '#AEBBD8', [-0.24 + (k % 5) * 0.12, -0.3 - Math.floor(k / 5) * 0.13, 0.02]);
  const phone = loose(HALL, 1.12, 0.945, -0.75); put(phone, box(0.4, 0.045, 0.07, 0.022), '#B5302A', undefined, undefined, 0.7); for (const x of [-0.17, 0.17]) put(phone, box(0.09, 0.07, 0.1, 0.03), '#B5302A', [x, -0.03, 0], undefined, 0.7);
  const clothes = [[-0.95, 0.42, 0.6, '#E9574A'], [-0.4, 0.5, 0.5, '#F2C230'], [0.2, 0.55, 0.72, '#FFFFFF'], [0.85, 0.4, 0.55, '#2F8A6B'], [1.3, 0.32, 0.42, '#C23C67']].map(([x, w, h, c]) => { const g = loose(TERRACE, x as number, 1.34, -0.5); put(g, box(w as number, h as number, 0.02, 0.008), c as string, [0, -(h as number) / 2, 0]); return g; });
  const diyas = Array.from({ length: 10 }, (_, k) => { const g = loose(TERRACE, -3.06 + k * 0.68, 0.2, D / 2 - 0.05); put(g, spin([[0, 0], [0.06, 0], [0.12, 0.07], [0.1, 0.07], [0, 0.045]], 14), '#C75F3C'); return g; });
  const torch = loose(KITCHEN, -0.28, 1.985, -1.02); put(torch, tube(0.055, 0.28, 14), '#2A3158', undefined, [0, 0, Math.PI / 2], 0.5); put(torch, spin([[0.055, -0.05], [0.09, 0.03], [0.09, 0.06], [0, 0.06]], 16), '#F2C230', [0.18, 0, 0], [0, 0, -Math.PI / 2], 0.6);
  const meds = loose(KITCHEN, 0.36, 1.57, -1.0); put(meds, box(0.34, 0.25, 0.2, 0.025), '#FFFFFF', undefined, undefined, 0.4); put(meds, box(0.15, 0.045, 0.01, 0.004), '#2F8A6B', [0, 0, 0.102]); put(meds, box(0.045, 0.15, 0.01, 0.004), '#2F8A6B', [0, 0, 0.102]);
  const pull = loose(STUDY, 1.02, 0.24, -0.4); put(pull, box(0.42, 0.24, 0.02, 0.008), WOOD2); put(pull, ball(0.026), BRASS, [0, 0, 0.025], undefined, 0.8); put(pull, box(0.38, 0.015, 0.5, 0.005), WOOD2, [0, -0.1, -0.26]); for (const x of [-0.19, 0.19]) put(pull, box(0.015, 0.16, 0.5, 0.005), WOOD, [x, -0.03, -0.26]);
  const snip = loose(STUDY, 1.02, 0.2, -0.6); for (const k of [1, -1]) { put(snip, hoop(0.05, 0.015, 18, 6), RED, [0.06 * k, -0.12, 0], undefined, 0.5); put(snip, box(0.032, 0.28, 0.01, 0.004), STEEL, [0.02 * k, 0.06, 0.005 * k], [0, 0, 0.2 * k], 0.9); }
  const plug = loose(HALL, 0.92, 0.84, -0.5); put(plug, box(0.12, 0.08, 0.1, 0.02), '#FFFFFF', undefined, undefined, 0.4); put(plug, hoop(0.07, 0.009, 24, 6), '#FFFFFF', [0.15, -0.03, 0], [Math.PI / 2, 0, 0]);
  const SHOW: Record<string, [Group, number, V3]> = { torch: [torch, 0.4, [0.04, 0, 0.1]], medicines: [meds, 0.36, [0, 0, 0.12]], scissors: [snip, 0.3, [0, 0, 0.05]], charger: [plug, 0.24, [0.05, 0, 0.05]], drill: [drill, 0.38, [0, 0, 0.1]], almirah: [wheel, 0.2, [0, 0, 0.05]], file: [blue, 0.3, [0, 0, 0.18]], calendar: [cal, 0.14, [0.12, -0.56, 0.08]] };

  for (const g of groups) {
    g.vao = gl.createVertexArray()!; gl.bindVertexArray(g.vao); g.count = g.i.length;
    ([[g.p, 3], [g.n, 3], [g.c, 4]] as const).forEach(([d, n], k) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW); g.p = g.n = g.c = g.i = [];
  }
  const flat = gl.createVertexArray()!; gl.bindVertexArray(flat); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const uniformsOf = solids.map((o) => ({ mid: new Float32Array(MAX * 3).map((_, k) => o.mid[k] ?? 0), half: new Float32Array(MAX * 3).map((_, k) => o.half[k] ?? 0) }));

  /* Moving it. */
  const goal: Want = { room: ALL, rect: { x: 0, y: 0, w: 1, h: 1 }, dark: 0, seek: false, lit: null, score: 0, almirah: 0, door: 0.12, show: '' };
  const cam = { x: 0, y: 4.35, w: 8.2, h: 10.2, rx: 0, ry: 0, rw: 1, rh: 1 }, on = ROOMS.map(() => 0), swing = ROOMS.map(() => ({ a: 0, v: 0 })), hand = { x: 0, y: 0, on: 0, tx: 0, ty: 0, ton: 0, seen: false };
  let id = 0, last = 0, clock = 0, stopped = false, sharp = 1, slow = 0, quiet = 0, first = true, dark = 0, almirah = 0, door = 0.12, lamps = 0, glow = 0, pullOut = 0, shown = '', seekAt: V3 = [0, 5, 1.2], seekOn = 0, yaw = 0, tilt = 0; const SKY = hex('#3D5AA8'), NIGHT = hex('#0E1538');
  const size = () => { const k = Math.min(devicePixelRatio || 1, 2) * sharp, w = Math.max(1, Math.round(canvas.clientWidth * k)), h = Math.max(1, Math.round(canvas.clientHeight * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  const draw = (time: number) => {
    id = 0; if (stopped || gl.isContextLost()) return;
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 0.016; if (last && time - last > 42 && time - last < 400 && ++slow > 20 && sharp > 0.45) { sharp *= 0.75; slow = 0; size(); } last = time; clock += dt; const t = still ? 0 : clock;
    let moved = 0; const k = (speed: number) => (still || first ? 1 : 1 - Math.exp(-dt * speed)), ease = (a: number, b: number, speed: number, weight = 1) => { const d = (b - a) * k(speed); moved = Math.max(moved, Math.abs(d) * weight); return a + d; };
    const cw = canvas.clientWidth, ch = canvas.clientHeight, R = goal.room === ALL ? null : ROOMS[goal.room], roof = goal.room === TERRACE;
    // The camera frames a room, or the whole house, inside the free part of the window.
    cam.x = ease(cam.x, R ? R.x : -0.15, 3.4); cam.y = ease(cam.y, roof ? TOP + 0.55 : R ? R.y + H / 2 : 4.3, 3.4); cam.w = ease(cam.w, roof ? 7.6 : R ? W + 0.34 : 8.1, 3.4); cam.h = ease(cam.h, roof ? 2.4 : R ? H + 0.34 : 10, 3.4);
    const g = goal.rect; cam.rx = ease(cam.rx, g.x + g.w / 2, 5, 0.001); cam.ry = ease(cam.ry, g.y + g.h / 2, 5, 0.001); cam.rw = ease(cam.rw, g.w, 5, 0.001); cam.rh = ease(cam.rh, g.h, 5, 0.001);
    hand.x = ease(hand.x, hand.tx, 12, 0.001); hand.y = ease(hand.y, hand.ty, 12, 0.001); hand.on = ease(hand.on, hand.ton, 6); yaw = ease(yaw, still || !hand.seen ? 0.09 : ((hand.tx / cw) * 2 - 1) * 0.17, 3); tilt = ease(tilt, still || !hand.seen ? 0.03 : 0.03 - ((hand.ty / ch) * 2 - 1) * 0.05, 3);
    const fov = 0.46, unit = Math.max(cam.h / cam.rh, cam.w / cam.rw), tan = Math.tan(fov / 2), dist = (unit * ch) / (2 * tan) + D / 2, sx = (cam.rx / cw) * 2 - 1, sy = 1 - (cam.ry / ch) * 2;
    const focus: V3 = [cam.x, cam.y, 0], eye = add(focus, [Math.sin(yaw) * Math.cos(tilt) * dist, Math.sin(tilt) * dist, Math.cos(yaw) * Math.cos(tilt) * dist]), z = norm(sub(eye, focus)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]), f = 1 / tan, near = Math.max(0.3, dist - 9), far = dist + 14, q = 1 / (near - far);
    const view = times(new Float32Array([f / (cw / ch), 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) * q, -1, 0, 0, 2 * far * near * q, 0]), new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1]));
    const screen = ([a, b, c]: V3) => { const w = view[3] * a + view[7] * b + view[11] * c + view[15]; return { x: (((view[0] * a + view[4] * b + view[8] * c + view[12]) / w) * 0.5 + 0.5) * cw, y: (0.5 - ((view[1] * a + view[5] * b + view[9] * c + view[13]) / w) * 0.5) * ch }; };
    /** The point in the room's front plane that is under a place on the screen. */
    const under = (px: number, py: number, depth: number): V3 => { const ray = add(add(mul(z, -1), mul(x, (((px / cw) * 2 - 1 - sx) * tan * cw) / ch)), mul(y, (1 - (py / ch) * 2 - sy) * tan)), far = (depth - eye[2]) / ray[2]; return add(eye, mul(ray, far)); };
    const fly = under(hand.x, hand.y, 0.9);

    dark = ease(dark, goal.dark, goal.dark > dark ? 9 : 4); almirah = ease(almirah, goal.almirah === 1 ? 1 : 0, 4); door = ease(door, goal.door, 3); lamps = ease(lamps, goal.score, 1.8);
    if (goal.show !== shown) { glow = still ? 1 : 0; shown = goal.show; } glow = ease(glow, shown ? 1 : 0, 4); pullOut = ease(pullOut, shown === 'scissors' ? 1 : 0, 4);
    const turn = Math.floor(t / 0.62) % 6, order = [KITCHEN, STUDY, DOOR, BEDROOM, STORE, HALL], hunt = order[turn]; seekOn = ease(seekOn, goal.seek ? 1 : 0, 6);
    if (goal.seek && !still) { const to = add([ROOMS[hunt].x, ROOMS[hunt].y, 0], [Math.sin(t * 5) * 1.1, 1.15 + Math.cos(t * 7) * 0.5, 0.3]); seekAt = [ease(seekAt[0], to[0], 9), ease(seekAt[1], to[1], 9), ease(seekAt[2], to[2], 9)]; }
    ROOMS.forEach((o, r) => {
      const inside = hand.on > 0.3 && !still && Math.abs(fly[0] - o.x) < W / 2 && fly[1] > o.y && fly[1] < o.y + H, base = goal.lit ? (goal.lit.includes(r) ? 1.12 : 0.1) : 0.86, want = goal.seek ? (r === hunt ? 0.42 : 0) : base * (1 - goal.dark) + (inside && goal.dark < 0.5 ? 0.3 : 0);
      on[r] = ease(on[r], want, want > on[r] ? 9 : 6); const p = swing[r]; if (!still) { const push = inside ? (fly[0] - o.x) * 0.24 : 0; p.v += ((push - p.a) * 26 - p.v * 1.5) * dt; p.a += p.v * dt; moved = Math.max(moved, Math.abs(p.v) * 0.004); } bulbs[r].turn[2] = p.a;
    });
    steel.forEach((d, i) => { const side = i ? 1 : -1, shake = goal.almirah === 2 && !still ? Math.max(0, Math.sin(t * 26)) * 0.07 * Math.max(0, Math.sin(t * 2.4)) : 0; d.turn[1] = side * (almirah * 1.75 + shake); }); wheel.hide = almirah > 0.12; wheel.turn[2] = -almirah * 30;
    blue.at[2] = -0.86 + (shown === 'file' ? glow * 0.3 : 0); gate.turn[1] = -door * 1.5; blanket.size = 1 + Math.sin(t * 1.6) * 0.012; phone.turn[2] = 0; cal.turn[2] = Math.sin(t * 1.1) * 0.025; clothes.forEach((c, i) => { c.turn[0] = Math.sin(t * 1.5 + i) * 0.16 + 0.08; }); const rise = pullOut; pull.at[2] = -0.4 + rise * 0.3; snip.at = local(STUDY, [1.02, 0.2 + rise * 0.42, -0.6 + rise * 0.35]); snip.turn = [mix(-1.5, 0, rise), 0, mix(0.4, 0.5 + Math.sin(t) * 0.08, rise)];
    const gone = shown === 'drill' ? glow : 0; drill.hide = shown !== 'drill'; drill.at = local(DOOR, [mix(0.5, -0.1, gone), 0.95 + Math.sin(t * 1.4) * 0.04, mix(-0.9, 0.35, gone)]); drill.size = 1.35; drill.turn[1] = -0.35 + Math.sin(t * 0.9) * 0.12;

    const w = canvas.width, h = canvas.height, sky = SKY.map((s, i) => mix(s, NIGHT[i], dark)) as V3; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(...(sky.map((s) => s ** (1 / 2.2)) as V3), 1); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const px = w / cw, beside = cam.rw < cw * 0.8, melt = [beside ? (cam.rx + cam.rw / 2 - 6) * px : 1e6, beside ? (cam.rx + cam.rw / 2 + 46) * px : 2e6, beside ? 1e6 : -(ch - (cam.ry + cam.rh / 2 + 2)) * px, beside ? 2e6 : -(ch - (cam.ry + cam.rh / 2 + 34)) * px] as [number, number, number, number];
    const u = main.u; gl.useProgram(main.p); gl.uniformMatrix4fv(u.uView, false, view); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uSky, ([0.34, 0.42, 0.74] as V3).map((a, i) => mix(a, [0.035, 0.05, 0.13][i], dark))); gl.uniform3fv(u.uWarm, [1, 0.74, 0.42]); gl.uniform1f(u.uDark, dark); gl.uniform3fv(u.uBack, sky); gl.uniform4f(u.uMelt, ...melt); gl.uniform3fv(u.uFly, seekOn > 0.02 ? seekAt : fly); gl.uniform1f(u.uFlyOn, Math.max(seekOn * 1.6, hand.on * mix(0.7, 1.5, dark)));
    let room = -2; const bulbAt = (r: number): V3 => { const c = bulbs[r]; return add(c.at, [Math.sin(c.turn[2]) * 0.6, -Math.cos(c.turn[2]) * 0.6, 0]); };
    for (const o of [...groups].sort((a, b) => a.room - b.room)) {
      if (o.hide) continue; if (o.room !== room) { room = o.room; const r = ROOMS[room], inside = room < TERRACE; gl.uniform1f(u.uInside, inside ? 1 : 0); gl.uniform1f(u.uPower, inside ? on[room] : 0); gl.uniform1i(u.uCount, solids[room]?.n ?? 0); if (r) { gl.uniform3fv(u.uLamp, bulbAt(room)); gl.uniform3fv(u.uLo, [r.x - W / 2, r.y, -D / 2]); gl.uniform3fv(u.uHi, [r.x + W / 2, r.y + H, D]); gl.uniform3fv(u.uMid, uniformsOf[room].mid); gl.uniform3fv(u.uHalf, uniformsOf[room].half); } }
      gl.uniform1f(u.uGlow, shown && SHOW[shown]?.[0] === o && shown !== 'almirah' ? glow * 0.1 : 0); gl.uniformMatrix4fv(u.uModel, false, matrix(o.at, o.turn, o.size)); gl.bindVertexArray(o.vao!); gl.drawElements(gl.TRIANGLES, o.count, gl.UNSIGNED_INT, 0);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(halo.p); gl.bindVertexArray(flat); gl.uniformMatrix4fv(halo.u.uView, false, view); gl.uniform3fv(halo.u.uX, x); gl.uniform3fv(halo.u.uY, y); gl.uniform4f(halo.u.uMelt, ...melt);
    const light = (at: V3, r: number, tint: V3, a: number, ring = 0) => { gl.uniform3fv(halo.u.uAt, at); gl.uniform1f(halo.u.uSize, r); gl.uniform4f(halo.u.uTint, ...tint, a); gl.uniform1f(halo.u.uRing, ring); gl.drawArrays(gl.TRIANGLES, 0, 6); };
    ROOMS.forEach((_, r) => { if (r < TERRACE && on[r] > 0.02) light(bulbAt(r), 0.5, [1, 0.74, 0.36], on[r] * 0.42); }); diyas.forEach((d, i) => { const a = clamp(lamps - i) * (1 - dark * 0.3); if (a > 0.01) { const fl = 1 + Math.sin(t * 9 + i * 2.1) * 0.07 + Math.sin(t * 23 + i) * 0.04, at = add(d.at, [0, 0.13, 0]); light(at, 0.075 * fl, [1, 0.9, 0.6], a * 1.6); light(at, 0.36 * fl, [1, 0.55, 0.16], a * 0.7); } });
    if (seekOn > 0.02) { light(seekAt, 0.07, [1, 1, 0.8], seekOn * 2); light(seekAt, 0.5, [0.85, 1, 0.3], seekOn * 0.55); }
    let mark: Frame['mark'] = null; if (shown && SHOW[shown]) { const [o, r, d] = SHOW[shown], at = add(o.at, d); gl.disable(gl.DEPTH_TEST); light(at, r * mix(2.4, 1, glow) * (1 + Math.sin(t * 3) * 0.03), [1, 0.84, 0.3], glow, 1); mark = screen(at); } gl.depthMask(true);
    onFrame({ mark, seek: seekOn > 0.3 ? screen(seekAt) : null, rooms: ROOMS.map((o, r) => { const rw = r === TERRACE ? 2 * W : W, rh = r === TERRACE ? 1.5 : H, a = screen([o.x - rw / 2, o.y + rh, D / 2]), b = screen([o.x + rw / 2, o.y, D / 2]); return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }; }) });
    first = false;
    // The curtain of small movements runs at half speed, and stops altogether when nobody touches the page.
    const busy = goal.seek || !!shown || goal.almirah === 2; quiet = moved < 0.0004 && !busy ? quiet + dt : 0; if (still || quiet > 6) { last = 0; } else id = requestAnimationFrame(draw);
  };
  const wake = () => { quiet = 0; if (!id && !stopped && !document.hidden) id = requestAnimationFrame(draw); };
  const watch = new ResizeObserver(() => { size(); wake(); }), seen = () => { last = 0; if (document.hidden) { cancelAnimationFrame(id); id = 0; } else wake(); }, ended = (e: Event) => { e.preventDefault(); lost(); };
  watch.observe(canvas); document.addEventListener('visibilitychange', seen); canvas.addEventListener('webglcontextlost', ended); size(); wake();
  return {
    want: (w) => { Object.assign(goal, w); wake(); }, wake,
    fly: (px, py, o) => { if (!hand.seen) { hand.x = px; hand.y = py; } hand.tx = px; hand.ty = py; hand.ton = o; hand.seen = true; if (!still) wake(); },
    stop: () => { stopped = true; cancelAnimationFrame(id); watch.disconnect(); document.removeEventListener('visibilitychange', seen); canvas.removeEventListener('webglcontextlost', ended); },
  };
}
