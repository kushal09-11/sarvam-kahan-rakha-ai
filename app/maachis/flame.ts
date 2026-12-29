/** The flame on the match, a small WebGL2 picture. It leans with movement and grows with the voice. Without WebGL2 a plain drawn flame stays. */
const V = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }`;
/** Also used for the match in the landing story. */
export const F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float t, size, lean, level;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 q = vec2(v.x * .62, (v.y + .86) * .9) / max(size, .02); float up = clamp(q.y, 0., 2.);
  q.x += lean * up * up * .5 + (n(vec2(q.x * 2., q.y * 2.6 - t * 3.4)) - .5) * .34 * up + sin(t * 9. + q.y * 5.) * .025 * up * (1. + level * 2.);
  float w = .27 * pow(max(up + .1, 0.), .55) * pow(max(1. - up / 1.45, 0.), .8) * 1.25, d = abs(q.x) / max(w, .001), body = (1. - smoothstep(.62, 1., d)) * step(-.06, q.y) * smoothstep(1.5, .9, up);
  float core = (1. - smoothstep(.1, .72, d)) * smoothstep(1.05, .15, up), blue = (1. - smoothstep(.0, .22, up)) * body;
  vec3 c = mix(vec3(.98, .27, .05), vec3(1., .72, .12), smoothstep(1., .3, d)); c = mix(c, vec3(1., .97, .78), core); c = mix(c, vec3(.25, .4, .95), blue * .55);
  float glow = exp(-dot(q - vec2(0., .5), q - vec2(0., .5)) * 2.6) * .42 * size * (1. - smoothstep(.75, 1., max(abs(v.x), abs(v.y)))); o = vec4(c * body + vec3(1., .5, .12) * glow * (1. - body), body + glow * .5);
}`;
/** level says how loud the voice is, 0 to 1. Returns set(on) and stop. */
export function flame(canvas: HTMLCanvasElement, level: () => number) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true }); if (!gl) return null;
  const p = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]] as const) { const x = gl.createShader(k)!; gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(p, n), [ut, us, ul, uv] = [u('t'), u('size'), u('lean'), u('level')]; let id = 0, want = 0, size = 0, loud = 0, lean = 0, was = 0, last = 0;
  const draw = (now: number) => {
    id = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    loud += (level() - loud) * 0.25; size += (want * (0.62 + loud * 0.5) - size) * (1 - Math.exp(-dt * (want ? 9 : 7))); const x = canvas.getBoundingClientRect().left; lean += (Math.max(-1, Math.min(1, (x - was) / 16)) - lean) * 0.12; was = x;
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (size > 0.01) { gl.uniform1f(ut, now / 1000); gl.uniform1f(us, size); gl.uniform1f(ul, lean); gl.uniform1f(uv, loud); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (want || size > 0.01) id = requestAnimationFrame(draw);
  };
  return { set: (on: number) => { want = on; if (!id) { last = performance.now(); was = canvas.getBoundingClientRect().left; id = requestAnimationFrame(draw); } }, stop: () => { cancelAnimationFrame(id); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
