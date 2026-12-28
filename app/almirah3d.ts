/**
 * The 3D almirah behind the first screen, written directly in WebGL2 so the app needs no 3D package.
 * One light does everything: it is the room's lamp, and when the power goes it becomes the torch in the visitor's hand.
 * Loaded only by the first screen. Everything it shows is decoration, so every word stays in the page itself.
 */
type V3 = [number, number, number];
type Mesh = { vao: WebGLVertexArrayObject; n: number };
type Shape = { p: number[]; n: number[]; i: number[] };
/** A thing that can move. Turned around y, then x, then z. */
type Node = { up?: Node; at: V3; turn: V3; size: number; world: Float32Array };
type Part = { mesh: Mesh; on: Node; color: V3; shine: number; metal: number; glow: number };
type Pose = { at: V3; turn: V3 };
export type Scene = { scroll: (beat: number, hold: number) => void; point: (x: number, y: number, touch: boolean) => void; ask: (i: number) => void; stop: () => void };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const soft = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
const lerp3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Screen colours are stored bent for the eye. Light has to be added up straight. */
const hex = (s: string): V3 => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2) as V3;

function times(a: Float32Array, b: Float32Array, out: Float32Array = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
}
function lens(fov: number, aspect: number, near: number, far: number, sx = 0, sy = 0) {
  const f = 1 / Math.tan(fov / 2), k = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0]);
}
function look(eye: V3, to: V3) {
  const z = norm(sub(eye, to)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), d = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]), x, y, z };
}
function place(n: Node) {
  const [a, b, c] = n.turn, sx = Math.sin(a), cx = Math.cos(a), sy = Math.sin(b), cy = Math.cos(b), sz = Math.sin(c), cz = Math.cos(c), s = n.size;
  const m = new Float32Array([(cy * cz + sy * sx * sz) * s, cx * sz * s, (-sy * cz + cy * sx * sz) * s, 0, (-cy * sz + sy * sx * cz) * s, cx * cz * s, (sy * sz + cy * sx * cz) * s, 0, sy * cx * s, -sx * s, cy * cx * s, 0, ...n.at, 1]);
  if (n.up) times(n.up.world, m, n.world); else n.world = m;
}

/* Shapes. Every edge is slightly round, because that is what catches the light on real steel. */
function box(w: number, h: number, d: number, r = 0.02): Shape {
  const half: V3 = [w / 2, h / 2, d / 2], q = Math.min(r, ...half) * 0.999, s: Shape = { p: [], n: [], i: [] };
  for (let axis = 0; axis < 3; axis++) for (const side of [1, -1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3, base = s.p.length / 3, cuts = (a: number) => [-half[a], -half[a] + q * 0.4, -half[a] + q, half[a] - q, half[a] - q * 0.4, half[a]];
    for (const b of cuts(v)) for (const a of cuts(u)) {
      const on: V3 = [0, 0, 0]; on[axis] = half[axis] * side; on[u] = a; on[v] = b;
      const core = on.map((x, i) => Math.min(half[i] - q, Math.max(q - half[i], x))) as V3, n = norm(sub(on, core));
      s.p.push(...add(core, mul(n, q))); s.n.push(...n);
    }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const a = base + y * 6 + x, b = a + 1, c = a + 6, e = c + 1; s.i.push(...(side > 0 ? [a, b, e, a, e, c] : [a, e, b, a, c, e])); }
  }
  return s;
}
/** Turns an outline around the y axis. Each line of the outline keeps its own direction, so corners stay sharp. */
function spin(line: [number, number][], seg = 28): Shape {
  const s: Shape = { p: [], n: [], i: [] };
  for (let k = 0; k + 1 < line.length; k++) {
    const [r0, y0] = line[k], [r1, y1] = line[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, base = s.p.length / 3;
    for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); s.p.push(r0 * c, y0, r0 * z, r1 * c, y1, r1 * z); s.n.push(nr * c, ny, nr * z, nr * c, ny, nr * z); }
    for (let j = 0; j < seg; j++) { const a = base + j * 2; s.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  return s;
}
const tube = (r: number, h: number, b = 0.012) => spin([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]]);
function hoop(R: number, r: number, seg = 48, side = 12): Shape {
  const s: Shape = { p: [], n: [], i: [] };
  for (let a = 0; a <= seg; a++) for (let b = 0; b <= side; b++) {
    const u = (a / seg) * Math.PI * 2, v = (b / side) * Math.PI * 2, n: V3 = [Math.cos(u) * Math.cos(v), Math.sin(u) * Math.cos(v), Math.sin(v)];
    s.p.push(Math.cos(u) * R + n[0] * r, Math.sin(u) * R + n[1] * r, n[2] * r); s.n.push(...n);
    if (a < seg && b < side) { const i = a * (side + 1) + b, j = i + side + 1; s.i.push(i, j, j + 1, i, j + 1, i + 1); }
  }
  return s;
}
/** Floor that curves up into the wall, so there is no line behind the almirah. */
function room(): Shape {
  const s: Shape = { p: [], n: [], i: [] }, line: [number, number, number, number][] = [[14, 0, 0, 1]];
  for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI / 2; line.push([-1.3 - Math.sin(a) * 1.4, 1.4 - Math.cos(a) * 1.4, Math.sin(a), Math.cos(a)]); }
  line.push([-2.7, 22, 1, 0]);
  line.forEach(([z, y, nz, ny], k) => { s.p.push(-34, y, z, 34, y, z); s.n.push(0, ny, nz, 0, ny, nz); if (k) { const a = k * 2 - 2; s.i.push(a, a + 1, a + 3, a, a + 3, a + 2); } });
  return s;
}

const VERT = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
uniform mat4 uModel, uView, uLight; out vec3 vP, vN; out vec4 vL;
void main(){ vec4 w = uModel * vec4(aP, 1.); vP = w.xyz; vN = mat3(uModel) * aN; vL = uLight * w; gl_Position = uView * w; }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vP, vN; in vec4 vL; out vec4 o;
uniform vec3 uColor, uEye, uLamp, uAim; uniform float uShine, uMetal, uGlow, uDark, uRoom, uEdge, uCore, uAlpha; uniform sampler2DShadow uShade;
float lit(vec3 n, vec3 l){
  vec3 q = vL.xyz / vL.w * .5 + .5; if (vL.w <= 0. || any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.;
  float bias = mix(.0016, .0004, clamp(dot(n, l), 0., 1.)), sum = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sum += texture(uShade, vec3(q.xy + vec2(x, y) * 1.3 / 1024., q.z - bias));
  return sum / 9.;
}
void main(){
  vec3 n = normalize(vN), v = normalize(uEye - vP), toLamp = uLamp - vP, l = normalize(toLamp); if (dot(n, v) < 0.) n = -n;
  float cone = smoothstep(uEdge, uCore, dot(-l, uAim)), s = lit(n, l), d = max(dot(n, l), 0.), power = cone * s * d; vec3 c;
  if (uRoom > .5) {
    // Day is exactly the page colour, so the picture has no border. Only shadows darken it.
    float gap = length(max(abs(vP.xz) - vec2(1.05, .45), 0.)), near = vP.y < .6 ? 1. - .42 * exp(-gap * 3.2) : 1.;
    vec3 day = uColor * mix(.72, 1., s * cone) * near, night = vec3(.0052, .0088, .0075) + uColor * vec3(1.08, 1., .84) * .12 * power * near;
    c = mix(day, night, uDark);
  } else {
    float ao = 1.; if (abs(vP.x) < 1.09 && vP.y > .2 && vP.y < 3.76 && vP.z < .5) ao = mix(.42, 1., smoothstep(-.5, .5, vP.z));
    vec3 h = normalize(l + v), r = reflect(-v, n); float up = n.y * .5 + .5, fres = pow(1. - max(dot(n, v), 0.), 4.);
    vec3 sky = mix(vec3(.30, .34, .32), vec3(.62, .67, .65), up) * mix(1., .045, uDark) * ao;
    float sheen = smoothstep(-.15, .75, r.y) * (.16 + .5 * uMetal) * mix(1., .05, uDark) * ao;
    float spot = pow(max(dot(n, h), 0.), mix(12., 140., uShine)) * mix(.12, 1.1, uShine) * s * cone;
    vec3 warm = mix(vec3(1.02, 1., .95), vec3(1.35, 1.14, .82), uDark);
    c = uColor * (sky + warm * power * mix(.72, 1.05, uDark)) + mix(vec3(1.), uColor, uMetal * .7) * (sheen * (.35 + fres) + spot * warm) + uColor * uGlow;
    c = c / (1. + max(max(c.r, max(c.g, c.b)) - .85, 0.));
  }
  o = vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.) * uAlpha;
}`;
const HALO_V = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uView; uniform vec3 uAt, uX, uY; uniform float uSize; out vec2 vUV;
void main(){ vUV = aP.xy; gl_Position = uView * vec4(uAt + (uX * aP.x + uY * aP.y) * uSize, 1.); }`;
const HALO_F = `#version 300 es
precision highp float; in vec2 vUV; uniform float uAlpha; out vec4 o;
void main(){ float r = length(vUV), g = exp(-pow((r - .5) * 7., 2.)) * .55 + exp(-r * r * 9.) * .12; o = vec4(vec3(1., .80, .32) * g, g * .35) * uAlpha; }`;

/** Where each numbered part of the story puts the camera and the almirah. The order matches the sections in welcome.tsx. */
const BEATS = [
  { doors: 1.06, dark: 0, mess: 0, yaw: -0.3, tilt: 0.1, zoom: 0.98, out: 0, wave: 0 },
  { doors: 1, dark: 1, mess: 1, yaw: 0.12, tilt: 0.07, zoom: 0.94, out: 0, wave: 0 },
  { doors: 0.98, dark: 0, mess: 0, yaw: -0.22, tilt: 0.1, zoom: 1, out: 0, wave: 1 },
  { doors: 1.02, dark: 0, mess: 0, yaw: -0.2, tilt: 0.16, zoom: 1.2, out: 0, wave: 0 },
  { doors: 0, dark: 0, mess: 0, yaw: 0.34, tilt: 0.06, zoom: 1.14, out: 0, wave: 0 },
  { doors: 0.94, dark: 0, mess: 0, yaw: -0.1, tilt: 0.09, zoom: 0.96, out: 1, wave: 0 },
  { doors: 1.04, dark: 0, mess: 0, yaw: -0.28, tilt: 0.1, zoom: 1, out: 0, wave: 0 },
];
type State = { [K in keyof (typeof BEATS)[number]]: number } & { d1: number; d2: number; card: number; wheel: number; near: number; lift1: number; lift2: number };

/** Returns null when the browser has no WebGL2, and the page shows a photo instead. still: no movement, one picture per part. */
export function start(canvas: HTMLCanvasElement, still: boolean, lost: () => void): Scene | null {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }); if (!gl) return null;
  const program = (v: string, f: string) => {
    const p = gl.createProgram()!; for (const [kind, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u: Record<string, WebGLUniformLocation | null> = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i)!; u[name] = gl.getUniformLocation(p, name); } return { p, u };
  };
  const main = program(VERT, FRAG), halo = program(HALO_V, HALO_F), depth = program(VERT, '#version 300 es\nprecision lowp float; void main(){}'); if (!main || !halo || !depth) return null;
  const mesh = (s: Shape): Mesh => {
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    [s.p, s.n].forEach((d, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.i), gl.STATIC_DRAW); return { vao, n: s.i.length };
  };
  const SHADE = 1024, shade = gl.createTexture(), frame = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, shade);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADE, SHADE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  /* Building the almirah. Units are roughly half a metre. */
  const nodes: Node[] = [], parts: Part[] = [];
  const node = (at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], up?: Node): Node => { const n = { up, at, turn, size: 1, world: new Float32Array(16) }; nodes.push(n); return n; };
  const put = (on: Node, s: Shape, color: string, shine = 0.25, metal = 0, glow = 0) => { parts.push({ mesh: mesh(s), on, color: hex(color), shine, metal, glow }); };
  const STEEL = '#7C9D90', EDGE = '#6E8F82', DEEP = '#56766A', BRASS = '#D9A021', INK = '#17302A', RED = '#A92A20', PAPER = '#F6F9F7', INSIDE = '#8FACA0';
  const still0 = node(), at = (x: number, y: number, z: number, up = still0, turn: V3 = [0, 0, 0]) => node([x, y, z], turn, up);
  put(at(0, 1.97, -0.47), box(2.2, 3.6, 0.05), INSIDE, 0.3, 0.2);
  for (const x of [-1.1, 1.1]) { put(at(x, 1.97, 0), box(0.07, 3.6, 0.98), STEEL, 0.45, 0.4); for (const z of [-0.4, 0.4]) put(at(x * 0.94, 0.1, z), box(0.13, 0.2, 0.13), INK, 0.3); }
  put(at(0, 3.79, 0), box(2.3, 0.09, 1.04), DEEP, 0.45, 0.4); put(at(0, 0.21, 0), box(2.24, 0.08, 1), DEEP, 0.45, 0.4);
  for (const y of [1.2, 2.05, 2.88]) put(at(0, y, -0.02), box(2.12, 0.045, 0.86), EDGE, 0.4, 0.3);
  const drawer = (y: number) => {
    const n = at(0, y, 0); put(at(0, 0, 0.4, n), box(2.06, 0.42, 0.05), STEEL, 0.45, 0.4); put(at(0, -0.17, -0.02, n), box(1.96, 0.03, 0.8), INSIDE);
    for (const x of [-0.97, 0.97]) put(at(x, -0.06, -0.02, n), box(0.03, 0.24, 0.8), EDGE); put(at(0, 0.02, 0.45, n), box(0.5, 0.05, 0.06, 0.025), BRASS, 0.8, 0.8); return n;
  };
  const upper = drawer(0.95), lower = drawer(0.49);
  const door = (side: number) => {
    const hinge = at(1.12 * side, 1.97, 0.5), c = -0.555 * side; put(at(c, 0, 0.03, hinge), box(1.1, 3.54, 0.055), STEEL, 0.5, 0.45);
    // A pressed panel, and slots to let the air in, as on every steel almirah.
    for (const [w, h, x, y] of [[0.8, 0.035, 0, 0.98], [0.8, 0.035, 0, -1.5], [0.035, 2.5, -0.4, -0.26], [0.035, 2.5, 0.4, -0.26]]) put(at(c + x, y, 0.065, hinge), box(w, h, 0.03, 0.014), EDGE, 0.5, 0.4);
    for (let k = 0; k < 4; k++) put(at(c, 1.24 + k * 0.1, 0.06, hinge), box(0.56, 0.03, 0.02, 0.009), DEEP, 0.2); return hinge;
  };
  const left = door(-1), right = door(1), wheel = at(-0.95, 0, 0.14, right);
  put(at(-0.95, 0, 0.075, right), box(0.17, 0.62, 0.03), DEEP, 0.6, 0.5); put(wheel, hoop(0.15, 0.024), BRASS, 0.85, 0.85);
  for (let k = 0; k < 3; k++) put(at(0, 0, 0, wheel, [0, 0, (k * Math.PI) / 3]), box(0.3, 0.032, 0.03, 0.014), BRASS, 0.85, 0.85); put(at(0, 0, 0.01, wheel, [Math.PI / 2, 0, 0]), tube(0.05, 0.07), BRASS, 0.85, 0.85);

  /* What is kept in it. Each thing has its place, and a place in the mess when nobody knows. */
  const things: { n: Node; kept: Pose; lost: Pose; late: number }[] = [];
  const thing = (kept: V3, lost: V3, spun: V3, up = still0, turn: V3 = [0, 0, 0]) => { const n = node([...kept], [...turn], up); things.push({ n, kept: { at: kept, turn }, lost: { at: lost, turn: spun }, late: (things.length * 0.618) % 1 }); return n; };
  const torch = thing([0.62, 3.18, 0.12], [-0.55, 3.5, 1.5], [0.9, 0.4, 1.9]);
  put(torch, tube(0.085, 0.36), RED, 0.6); put(at(0, 0.235, 0, torch), spin([[0.085, -0.055], [0.135, 0.02], [0.135, 0.07], [0.115, 0.07], [0.1, 0.03], [0, 0.03]]), '#C9D3CF', 0.9, 0.7); put(at(0, 0.03, 0.085, torch), box(0.045, 0.09, 0.03, 0.012), PAPER);
  const files = (['#8A4A5E', '#C6B58A', '#2E5E8C', '#A9B8AE', '#4B6F62'] as const).map((c, k) => { const n = thing([-0.8 + k * 0.15, 3.23, -0.02], [-1.5 + k * 0.62, 0.55 + ((k * 7) % 5) * 0.72, 1.15 + (k % 2) * 0.5], [0.5 + k, k * 1.3, 0.8 - k * 0.7]); put(n, box(0.12, 0.62, 0.52, 0.018), c, 0.3); put(at(0, -0.14, 0.262, n), box(0.075, 0.2, 0.01, 0.004), PAPER); return n; });
  // The card waits beside the sentence, then rides it into the blue file.
  const card = node(); put(card, box(0.36, 0.235, 0.014, 0.007), '#2E5E8C', 0.55); put(at(0, 0.06, 0.003, card), box(0.36, 0.05, 0.014, 0.006), PAPER, 0.5); put(at(-0.1, -0.03, 0.003, card), box(0.09, 0.075, 0.014, 0.006), BRASS, 0.7, 0.6); put(at(0.07, -0.05, 0.002, card), box(0.14, 0.02, 0.014, 0.005), '#A9B8AE');
  const meds = thing([-0.55, 2.26, 0.1], [0.75, 2.95, 1.55], [0.6, 1, -0.5]); put(meds, box(0.52, 0.37, 0.4, 0.035), PAPER, 0.4); put(at(0, 0, 0.2, meds), box(0.2, 0.065, 0.02, 0.008), RED); put(at(0, 0, 0.2, meds), box(0.065, 0.2, 0.02, 0.008), RED);
  for (const [x, h, far] of [[0.2, 0.42, 0.4], [0.55, 0.32, 1.5]]) { const n = thing([x, 2.075 + h / 2, 0], [far, 0.85 + h, 1.9], [1.2, 0.3, far]); put(n, tube(0.15, h), '#BFCBC6', 0.85, 0.75); put(at(0, h / 2 + 0.01, 0, n), tube(0.158, 0.05), '#D4DDD9', 0.85, 0.75); }
  const book = thing([0.84, 2.09, 0.2], [-1.25, 1.75, 1.7], [1, 0.8, 0.4], still0, [0, 0.35, 0]); put(book, box(0.2, 0.035, 0.28, 0.01), '#1F3557', 0.3);
  (['#D8C9A6', '#8A4A5E', '#4F7A8A'] as const).forEach((c, k) => put(thing([-0.55, 1.3 + k * 0.165, -0.02], [-0.95 + k * 0.35, 0.16 + k * 0.17, 1.6], [0.1 * k, 0.4 + k * 0.5, 0.06]), box(0.82, 0.155, 0.62, 0.07), c, 0.05));
  const drill = thing([0.45, 1.5, 0.08], [1.35, 1.9, 1.7], [0.3, -0.9, 0.9]);
  put(at(0, 0.1, 0, drill, [0, 0, Math.PI / 2]), tube(0.095, 0.36, 0.03), '#C8641E', 0.45); put(at(-0.24, 0.1, 0, drill, [0, 0, Math.PI / 2]), spin([[0, -0.07], [0.075, -0.07], [0.045, 0.07], [0, 0.07]]), INK, 0.6, 0.4); put(at(-0.4, 0.1, 0, drill, [0, 0, Math.PI / 2]), tube(0.014, 0.22, 0.004), '#C9D3CF', 0.9, 0.8);
  put(at(0.08, -0.08, 0, drill, [0, 0, 0.14]), box(0.11, 0.28, 0.12, 0.035), INK, 0.3); put(at(0.09, -0.24, 0, drill), box(0.25, 0.1, 0.17, 0.03), '#C8641E', 0.45);
  const tag = at(0.24, -0.08, 0.1, drill, [0, 0, -0.12]); put(tag, box(0.2, 0.3, 0.012, 0.006), PAPER); for (const y of [0.03, -0.03, -0.09]) put(at(0, y, 0.006, tag), box(0.13, 0.016, 0.01, 0.004), '#A9B8AE'); put(at(0, 0.11, 0.004, tag), hoop(0.022, 0.008, 20, 8), BRASS, 0.8, 0.7);
  const snip = thing([-0.35, -0.12, 0.1], [0.15, 2.3, 2.1], [0.6, 0.5, 1.3], lower, [-Math.PI / 2, 0, 0.7]);
  for (const s of [1, -1]) { put(at(0.085 * s, -0.17, 0, snip), hoop(0.07, 0.02, 28, 10), RED, 0.5); put(at(0.028 * s, 0.09, 0.006 * s, snip, [0, 0, 0.2 * s]), box(0.045, 0.4, 0.012, 0.005), '#C9D3CF', 0.9, 0.8); }
  const plug = thing([0.35, -0.08, 0.1], [-0.35, 1.3, 2.0], [0.4, 0.9, 0.2], upper); put(plug, box(0.2, 0.13, 0.17, 0.03), PAPER, 0.4); put(at(-0.24, -0.04, 0, plug, [Math.PI / 2, 0, 0]), hoop(0.11, 0.013, 32, 8), PAPER); put(at(-0.24, -0.015, 0.01, plug, [Math.PI / 2, 0, 0]), hoop(0.09, 0.013, 32, 8), PAPER);

  const cal = node(); put(cal, box(0.98, 1.06, 0.05), PAPER, 0.2); put(at(0, 0.45, 0.028, cal), box(0.98, 0.2, 0.05), RED, 0.35);
  const days: V3[] = []; for (let k = 0; k < 20; k++) { const p: V3 = [-0.36 + (k % 5) * 0.18, 0.21 - Math.floor(k / 5) * 0.19, 0.03]; days.push(p); put(at(...p, cal), box(0.1, 0.1, 0.02, 0.008), k === 13 ? RED : '#A9B8AE'); }
  const pages = [0, 1, 2].map((k) => { const n = at(0, 0.56, 0.06 + k * 0.012, cal); put(at(0, -0.54, 0, n), box(0.98, 1.06, 0.008, 0.003), PAPER, 0.15); put(at(0, -0.11, 0.004, n), box(0.98, 0.2, 0.008, 0.003), RED, 0.35); for (let j = 0; j < 20; j++) put(at(-0.36 + (j % 5) * 0.18, -0.35 - Math.floor(j / 5) * 0.19, 0.006, n), box(0.1, 0.1, 0.008, 0.003), '#A9B8AE'); return n; });
  for (const x of [-0.28, 0.28]) put(at(x, 0.56, 0.05, cal, [0, Math.PI / 2, 0]), hoop(0.06, 0.012, 24, 8), BRASS, 0.8, 0.7);
  // The voice: a row of bars from the words to the shelf.
  const bars = Array.from({ length: 15 }, () => { const n = node(); put(n, box(0.055, 0.5, 0.055, 0.027), BRASS, 0.4, 0.2, 0.12); return n; });
  const roomMesh = mesh(room()), ring = mesh(hoop(1, 0.075, 64, 12)), quad = mesh({ p: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], n: Array(12).fill(0), i: [0, 1, 2, 0, 2, 3] }), wall = hex('#E6ECE8');

  /* Moving it. The scroll says where everything should be, and everything follows with a little weight. */
  const wide = matchMedia('(min-aspect-ratio: 11/10)'); let beat = 0, hold = 0, asked = 0, stopped = false, asleep = false, id = 0, last = 0, clock = 0, sharp = 1, slowFrames = 0, quiet = 0;
  const now: State = { ...BEATS[0], doors: still ? BEATS[0].doors : 0, d1: 0, d2: 0, card: 0, wheel: 0, near: 0, lift1: 0, lift2: 0 }, hand = { x: 0, y: 0, tx: 0, ty: 0, seen: false };
  let ringAt: V3 = [0.62, 3.1, 0.6], ringSize = 0.36, ringOn = 0, focus: V3 = [0, 1.95, 0], aimAt: V3 = [0, 2, 0.5];
  const spot = (n: Node, d: V3 = [0, 0, 0]): V3 => { const m = n.world; return [m[12] + d[0], m[13] + d[1], m[14] + d[2]]; };

  const draw = (time: number) => {
    id = 0; if (stopped || gl.isContextLost()) return;
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 0.016; if (last && time - last > 45 && time - last < 400 && ++slowFrames > 24 && sharp > 0.5) { sharp *= 0.75; slowFrames = 0; size(); }
    last = time; clock += dt; const t = still ? 0 : clock, k = (speed: number) => (still ? 1 : 1 - Math.exp(-dt * speed)), i = Math.min(BEATS.length - 1, Math.floor(beat)), f = soft(0.12, 0.88, beat - i), from = BEATS[i], to = BEATS[Math.min(BEATS.length - 1, i + 1)], here = Math.round(beat);
    let moved = 0; const go = (key: keyof State, v: number, speed = 5) => { const d = (v - now[key]) * k(speed); now[key] += d; moved = Math.max(moved, Math.abs(d)); };
    for (const key of Object.keys(from) as (keyof typeof from)[]) go(key, key === 'dark' ? mix(from.dark, to.dark, soft(0.32, 0.62, beat - i)) : mix(from[key], to[key], f), key === 'dark' ? 12 : key === 'doors' ? 3.6 : 5);
    // The safety word turns the wheel, and only then do the doors move.
    const done = still ? 1 : hold; if (here === 4) { go('wheel', done * Math.PI * 2, 6); if (beat === 4) go('doors', soft(0.62, 1, done) * 0.4, 4); }
    go('card', beat < 2 ? 0 : beat === 2 ? soft(0.08, 0.8, done) : 1, 6);
    const hunt = now.mess * (still ? 0.7 : 1), rummage = (o: number) => hunt * (0.5 + 0.45 * Math.sin(t * 1.5 + o)), want = here === 3 ? asked : -1;
    go('d1', Math.max(want === 3 ? 1 : 0, rummage(0)), 5); go('d2', Math.max(want === 2 ? 1 : 0, rummage(2.4)), 5); go('near', here === 3 ? 1 : here === 4 ? 0.75 : 0, 4);

    go('lift1', want === 3 ? soft(0.55, 0.9, now.d1) : 0, 5); go('lift2', want === 2 ? soft(0.55, 0.9, now.d2) : 0, 5);
    left.turn[1] = -now.doors * 2.0 - hunt * 0.12 * Math.sin(t * 1.1); right.turn[1] = now.doors * 2.0 + hunt * 0.12 * Math.sin(t * 1.3 + 1); wheel.turn[2] = -now.wheel; upper.at[2] = now.d1 * 0.62; lower.at[2] = now.d2 * 0.62;
    for (const { n, kept, lost, late } of things) {
      const m = soft(late * 0.35, 0.65 + late * 0.35, now.mess), sway = m * 0.12; let to = lerp3(kept.at, n.up === still0 ? lost.at : sub(lost.at, n.up!.at), m); to[1] += Math.sin(m * Math.PI) * 0.25;
      n.at = add(to, [Math.sin(t * 0.7 + late * 9) * sway, Math.sin(t * 0.9 + late * 21) * sway, 0]); n.turn = lerp3(kept.turn, add(lost.turn, [t * 0.12, t * 0.16 * (late - 0.5), 0]), m);
    }
    // Asked for, a thing in a drawer rises out of it, or the drawer's own front would hide it.
    for (const [n, up, turn] of [[snip, now.lift2, [-0.25, 0.2, 0.5]], [plug, now.lift1, [0.35, -0.3, 0]]] as [Node, number, V3][]) if (up > 0.001) { n.at = add(n.at, [0, up * 0.5, up * 0.12]); n.turn = lerp3(n.turn, turn, up); }
    const o = soft(0, 1, now.out); if (o > 0.001) { drill.at = lerp3(drill.at, [1.0, 1.55 + Math.sin(t * 1.1) * 0.035, 1.75], o); drill.turn = lerp3(drill.turn, [0, -0.35 + Math.sin(t * 0.8) * 0.06, 0], o); drill.size = mix(1, 1.45, o); } else drill.size = 1;
    cal.at = [mix(-3.4, wide.matches ? -1.9 : -1.15, o), mix(4.6, wide.matches ? 2.7 : 3.1, o) + Math.sin(t * 0.9 + 2) * 0.03, wide.matches ? 1.75 : 1.9]; cal.turn = [-0.06, 0.3, mix(-0.5, 0, o)]; cal.size = Math.max(0.001, o); pages.forEach((n, j) => { n.turn[0] = (-6.12 + j * 0.03) * soft(0.45 + (2 - j) * 0.15, 0.7 + (2 - j) * 0.15, now.out); });

    /* Camera: beside the words on a wide screen, above them on a phone. */
    const w = canvas.width, h = canvas.height, side = wide.matches, target = want >= 0 ? spot([torch, meds, snip, plug][want]) : here === 4 ? spot(wheel) : ([0, 1.95, 0] as V3);
    const pull = now.near * (side ? 0.55 : 0.72), goal: V3 = [target[0] * pull * (side ? 0.35 : 1), mix(1.95, target[1], pull), target[2] * pull]; focus = lerp3(focus, goal, k(4)); hand.x += (hand.tx - hand.x) * k(7); hand.y += (hand.ty - hand.y) * k(7); moved = Math.max(moved, Math.hypot(hand.tx - hand.x, hand.ty - hand.y) * 0.1, Math.hypot(...sub(goal, focus)) * 0.05);
    const fov = 0.5, dist = 3.95 / (2 * Math.tan(fov / 2) * (side ? 0.72 : 0.42)) / now.zoom, yaw = now.yaw * (side ? 1 : 0.75) + (still ? 0 : hand.x * 0.13), tilt = now.tilt + (want >= 2 ? 0.12 : 0) * now.near - (still ? 0 : hand.y * 0.05), sx = side ? 0.4 : 0, sy = side ? -0.02 : mix(0.27, 0.37, soft(0, 1, Math.max(1 - beat, 1 - Math.abs(beat - 3), beat - 5))), narrow = side ? 1 : 0.62;
    const eye = add(focus, [Math.sin(yaw) * Math.cos(tilt) * dist, Math.sin(tilt) * dist, Math.cos(yaw) * Math.cos(tilt) * dist]), cam = look(eye, focus), view = times(lens(fov, w / h, 0.5, 60, sx, sy), cam.m);

    /* The torch points where the hand points. On a phone it searches by itself until a finger takes it. */
    const auto = !hand.seen, px = auto ? sx + Math.sin(t * 0.7) * 0.34 : hand.x, py = auto ? sy + Math.sin(t * 1.13 + 1) * 0.36 : hand.y, tan = Math.tan(fov / 2);
    const ray = add(add(mul(cam.z, -1), mul(cam.x, ((px - sx) * tan * w) / h)), mul(cam.y, (py - sy) * tan)), reach = ray[2] < -0.05 ? Math.min(30, (eye[2] - 0.6) / -ray[2]) : 12, hit = add(eye, mul(ray, reach)); aimAt = lerp3(aimAt, hit, k(14));
    const dark = now.dark, lamp = lerp3([-2.6, 7.2, 7.4], add(eye, add(mul(cam.x, 0.9), mul(cam.y, -0.55))), dark), lampTo = lerp3([0, 1.7, 0], aimAt, dark), aim = norm(sub(lampTo, lamp)), light = times(lens(mix(0.95, 0.42, dark), 1, 2, 30), look(lamp, lampTo).m);

    /* The voice, and the card riding on it. */
    const slot = spot(files[2], [0, 0.34, 0.06]), mouth: V3 = side ? [-2.5, 1.5, 1.9] : [1.0, 0.1, 2.4], along = (q: number): V3 => { const p = lerp3(mouth, slot, q); p[1] += Math.sin(q * Math.PI) * 0.75; p[2] += Math.sin(q * Math.PI) * 0.7; return p; };
    bars.forEach((n, j) => { const q = (j + 0.5) / bars.length, on = now.wave * soft(0, 0.12, q) * soft(1, 0.8, q); n.at = add(along(q * 0.92), [0, -0.1, -0.3]); n.turn[2] = side ? 0 : Math.PI / 2 - 0.35; n.size = Math.max(0.001, on * (0.45 + 0.75 * Math.abs(Math.sin(t * 5.2 - j * 0.85) * Math.sin(t * 1.7 + j * 0.5)) + (still ? 0.3 * (j % 3) : 0))); });
    const q = now.card, ride = along(q), loose = 1 - q; card.at = q > 0.995 ? slot : ride; card.turn = [0, mix(0.35, 0.75, q) + Math.sin(q * Math.PI) * 1.4, Math.sin(q * Math.PI * 2) * 0.25]; card.size = now.mess > 0.4 || beat < 1.2 ? 0.001 : mix(1, 1.5, loose) * soft(1.2, 1.8, beat);
    nodes.forEach(place);

    /* The ring marks the exact spot. It is the same mark people see on their own photo. */
    const mark: [V3, number] = here === 2 ? [q > 0.9 ? add(slot, [0, 0, 0.2]) : along(q), 0.3] : here === 3 ? [[spot(torch, [0, 0.05, 0.15]), spot(meds, [0, 0, 0.25]), spot(snip, [0, 0.05, 0]), spot(plug, [-0.1, 0.05, 0.05])][asked], [0.34, 0.4, 0.33, 0.3][asked]] : here === 4 ? [spot(wheel, [0, 0, 0.05]), 0.32] : here === 5 ? (done < 0.5 ? [spot(drill, [0.05, 0, 0.2]), 0.52] : [add(cal.at, [days[13][0] + 0.02, days[13][1], 0.12]), 0.12]) : here === 6 ? [add(slot, [0, 0, 0.2]), 0.3] : [spot(torch, [0, 0.05, 0.15]), 0.34];
    const lead = sub(mark[0], ringAt); ringAt = lerp3(ringAt, mark[0], k(6)); ringSize = mix(ringSize, mark[1], k(6)); moved = Math.max(moved, Math.hypot(...lead) * 0.05);
    const see = here === 1 ? 0 : here === 0 ? soft(0.55, 0.8, now.doors) : here === 2 ? soft(0.8, 1, q) : 1; ringOn += (see - ringOn) * k(5); moved = Math.max(moved, Math.abs(see - ringOn) * 0.05);

    /* Shadows first, then the picture, then the ring over everything. */
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(depth.p); const u = main.u, each = (full: boolean) => { for (const p of parts) { if (p.on.size < 0.01 || (p.on.up && p.on.up.size < 0.01)) continue; gl.uniformMatrix4fv((full ? main : depth).u.uModel, false, p.on.world); if (full) { gl.uniform3fv(u.uColor, p.color); gl.uniform1f(u.uShine, p.shine); gl.uniform1f(u.uMetal, p.metal); gl.uniform1f(u.uGlow, p.glow); } gl.bindVertexArray(p.mesh.vao); gl.drawElements(gl.TRIANGLES, p.mesh.n, gl.UNSIGNED_SHORT, 0); } };
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, SHADE, SHADE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(depth.u.uView, false, light); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 3); each(false); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, shade); gl.useProgram(main.p); gl.uniform1f(u.uRoom, 0);
    gl.uniformMatrix4fv(u.uView, false, view); gl.uniformMatrix4fv(u.uLight, false, light); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLamp, lamp); gl.uniform3fv(u.uAim, aim); gl.uniform1f(u.uDark, dark); gl.uniform1f(u.uEdge, mix(-0.2, Math.cos(0.17 * narrow), dark)); gl.uniform1f(u.uCore, mix(-0.1, Math.cos(0.085 * narrow), dark)); gl.uniform1f(u.uAlpha, 1);
    each(true); gl.uniform1f(u.uRoom, 1); gl.uniform3fv(u.uColor, wall); gl.uniformMatrix4fv(u.uModel, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); gl.bindVertexArray(roomMesh.vao); gl.drawElements(gl.TRIANGLES, roomMesh.n, gl.UNSIGNED_SHORT, 0);
    if (ringOn > 0.01) {
      const pulse = still ? 1 : 1 + Math.min(0.5, Math.hypot(...lead)) * 0.5, r = ringSize * pulse * mix(1.8, 1, ringOn), m = new Float32Array([...mul(cam.x, r), 0, ...mul(cam.y, r), 0, ...mul(cam.z, r), 0, ...ringAt, 1]);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(halo.p); gl.uniformMatrix4fv(halo.u.uView, false, view); gl.uniform3fv(halo.u.uAt, ringAt); gl.uniform3fv(halo.u.uX, cam.x); gl.uniform3fv(halo.u.uY, cam.y); gl.uniform1f(halo.u.uSize, r * 2); gl.uniform1f(halo.u.uAlpha, ringOn * 0.8); gl.bindVertexArray(quad.vao); gl.drawElements(gl.TRIANGLES, quad.n, gl.UNSIGNED_SHORT, 0);
      gl.useProgram(main.p); gl.uniform1f(u.uRoom, 0); gl.uniform1f(u.uGlow, 0.55); gl.uniform1f(u.uAlpha, ringOn); gl.uniform1f(u.uShine, 0.8); gl.uniform1f(u.uMetal, 0.6); gl.uniform3fv(u.uColor, hex(BRASS)); gl.uniformMatrix4fv(u.uModel, false, m); gl.bindVertexArray(ring.vao); gl.drawElements(gl.TRIANGLES, ring.n, gl.UNSIGNED_SHORT, 0);
    }
    // Nothing moving means nothing to draw, so an open page does not eat the battery.
    quiet = moved < 0.00025 && now.mess < 0.01 && now.wave < 0.01 && now.out < 0.01 ? quiet + 1 : 0; if (quiet > 20 || still) { asleep = true; last = 0; } else id = requestAnimationFrame(draw);
  };
  const wake = () => { asleep = false; quiet = 0; if (!id && !stopped && !document.hidden) id = requestAnimationFrame(draw); };
  function size() { const k = Math.min(devicePixelRatio || 1, 2) * sharp, w = Math.max(1, Math.round(canvas.clientWidth * k)), h = Math.max(1, Math.round(canvas.clientHeight * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
  const watch = new ResizeObserver(() => { size(); wake(); }), seen = () => { last = 0; if (document.hidden) { cancelAnimationFrame(id); id = 0; } else wake(); }, gone = (e: Event) => { e.preventDefault(); lost(); };
  watch.observe(canvas); document.addEventListener('visibilitychange', seen); canvas.addEventListener('webglcontextlost', gone); size(); wake();
  return {
    scroll: (b, h) => { beat = still ? Math.round(b) : b; hold = h; if (asleep || !id) wake(); },
    point: (x, y, touch) => { hand.tx = touch ? hand.tx : x; hand.ty = touch ? hand.ty : y; if (touch) { hand.x = hand.tx = x; hand.y = hand.ty = y; } hand.seen = true; if (!still) wake(); },
    ask: (n) => { asked = n; wake(); },
    stop: () => { stopped = true; cancelAnimationFrame(id); watch.disconnect(); document.removeEventListener('visibilitychange', seen); canvas.removeEventListener('webglcontextlost', gone); },
  };
}
