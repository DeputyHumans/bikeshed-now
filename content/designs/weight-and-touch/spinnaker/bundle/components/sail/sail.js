// SPDX-License-Identifier: Apache-2.0
// The pointer is the wind. Move it across the sail and the cloth fills, luffs and settles; nothing moves until then.
//
// Markup: sail.html. Each .sail holds a picture of the sail in a steady breeze, which this script draws again and blows on. A
// button inside it, if there is one, sends a gust from the keyboard. Without this script, or WebGL 2, or with less motion
// asked for, the picture stays as it is.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const SLOW = 0.07; // seconds to a frame: a device that takes longer keeps the picture

  // The cloth is a net of points. Lengths are a sail's own: about four across the foot, seen from four in front of it.
  const COLS = 48, ROWS = 32, N = COLS * ROWS, STEP = 1 / 600;
  const EYE = [0, 0.02, 4.2], TALL = 0.225, WIDE = TALL * 2400 / 1148; // half of what the picture shows, one from the eye
  const HEAD = [0.25, 2.55, -0.25], LEFT = [-1.84, 0.36, 0], RIGHT = [1.86, 0.10, 0]; // where it is held
  const BREEZE = [-0.7, 0.1, 1], EVEN = 1.0;

  // Every row is cut wider than the gap it hangs in, so there is something for the wind to fill.
  const wide = (v) => 0.16 + 4.45 * Math.sin(Math.min(v * 1.12, 1) * Math.PI / 2) ** 0.95;
  // How it lies in the breeze: worked out once by the rules below, from a flat cut, and kept to a ten-thousandth.
  const REST = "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";
  function rested() {
    const bytes = Uint8Array.from(atob(REST), (c) => c.charCodeAt(0)), whole = new Int16Array(bytes.buffer);
    return Float32Array.from(whole, (v) => v / 8192);
  }

  /** What joins the points: along the cloth and down it, across the bias, and over every second one, so it will not crease sharp. */
  function links() {
    const out = [], tall = 2.75 / (ROWS - 1);
    const add = (a, b, l, soft) => out.push([a, b, l, soft]);
    const w = (j) => wide(j / (ROWS - 1)) / (COLS - 1);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const a = j * COLS + i, u = i / (COLS - 1) * 2 - 1, long = tall * (1 + 0.16 * (1 - u * u));
      if (i + 1 < COLS) add(a, a + 1, w(j), 2e-7);
      if (j + 1 < ROWS) add(a, a + COLS, long, 2e-7);
      if (i + 1 < COLS && j + 1 < ROWS) { const d = Math.hypot((w(j) + w(j + 1)) / 2, long); add(a, a + COLS + 1, d, 2e-5); add(a + 1, a + COLS, d, 2e-5); }
      if (i + 2 < COLS) add(a, a + 2, 2 * w(j), 6e-4);
      if (j + 2 < ROWS) add(a, a + 2 * COLS, 2 * long, 6e-4);
    }
    return out;
  }

  const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;`;
  const VERTEX = COMMON + `
in vec2 uv; uniform sampler2D cloth; uniform vec4 eye, view; uniform vec2 size;
out vec2 st; out vec3 place, across, down;
vec4 w(float t) { float s = 1.0 - t; return vec4(s*s*s, 3.0*t*t*t - 6.0*t*t + 4.0, 3.0*s*s*s - 6.0*s*s + 4.0, t*t*t) / 6.0; }
vec4 d(float t) { float s = 1.0 - t; return vec4(-s*s, 3.0*t*t - 4.0*t, -3.0*s*s + 4.0*s, t*t) / 2.0; }
vec3 get(ivec2 p) { ivec2 m = ivec2(size) - 1, q = clamp(p, ivec2(0), m); vec3 a = texelFetch(cloth, q, 0).xyz; ivec2 o = p - q; if (o == ivec2(0)) return a; return 2.0 * a - texelFetch(cloth, clamp(q - o, ivec2(0), m), 0).xyz; }
void main() {
  vec2 g = uv * (size - 1.0), f = floor(min(g, size - 1.001)), t = g - f; vec4 wx = w(t.x), wy = w(t.y), dx = d(t.x), dy = d(t.y);
  vec3 p = vec3(0), a = vec3(0), b = vec3(0);
  for (int j = 0; j < 4; j++) { vec3 r = vec3(0), s = vec3(0); for (int i = 0; i < 4; i++) { vec3 c = get(ivec2(f) + ivec2(i - 1, j - 1)); r += c * wx[i]; s += c * dx[i]; } p += r * wy[j]; a += s * wy[j]; b += r * dy[j]; }
  st = uv; place = p; across = a; down = b; vec3 q = p - eye.xyz; gl_Position = vec4((q.x + view.x * q.z) / view.z, (q.y + view.y * q.z) / view.w, -q.z - 2.0, -q.z);
}`;
  const CLOTH = `
in vec2 st; in vec3 place, across, down; uniform vec4 eye; uniform vec2 pixel; uniform vec3 tint[4];
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float line(float d, float half_, float w) { return clamp((half_ - abs(d)) / max(w, 1e-6) + 0.5, 0.0, 1.0) * min(1.0, 1.0); }
const float GORES = 11.0;
int gore(float k) { int i = int(k); return i == 7 ? 2 : (i % 2 == 0 ? 1 : 0); }
// what a square of the sail is made of: its colour, how many thicknesses, and thread
void made(out vec3 dye, out float layers, out float thread) {
  vec2 cm = vec2(st.x * 4.6, st.y * 3.3); // the cut cloth, in its own units
  float w = 0.16 + 4.45 * pow(sin(min(st.y * 1.12, 1.0) * 1.5708), 0.95);
  float x = (st.x - 0.5) * w; vec2 fw = vec2(fwidth(x), fwidth(cm.y));
  float g = st.x * GORES, k = clamp(floor(g), 0.0, GORES - 1.0), e = (fract(g) - 0.5); float edge = (0.5 - abs(e)) * w / GORES; float side = sign(e);
  if (st.x * GORES >= GORES) edge = 0.0;
  dye = tint[gore(k)];
  float next = clamp(k + side, 0.0, GORES - 1.0); vec3 other = tint[gore(next)]; float pw = max(fw.x, 1e-5) ;
  float mixed = clamp(0.5 - edge / pw, 0.0, 0.5); if (next != k) dye = mix(dye, other, mixed);
  layers = 1.0; thread = 0.0;
  float lap = 0.011;
  if (next != k) { layers += clamp((lap - edge) / pw + 0.5, 0.0, 1.0);
    float z = abs(fract(cm.y / 0.0125) - 0.5) * 2.0; thread = line(edge - 0.0022 - z * 0.0052, 0.0008, pw); }
  // panels across
  float row = cm.y / 0.46 + 0.0; float re = abs(fract(row) - 0.5) * -1.0 + 0.5; re *= 0.46; float ln = max(fw.y, 1e-5);
  if (row > 0.6) { layers += clamp((lap * 0.8 - re) / ln + 0.5, 0.0, 1.0); float z = abs(fract(x / 0.0125) - 0.5) * 2.0; thread = max(thread, line(re - 0.0020 - z * 0.0042, 0.0008, ln)); }
  // corner patches: layer upon layer toward the ring
  float yl = (1.0 - st.y) * 3.15; for (int s = -1; s < 2; s += 2) { vec2 q = vec2(0.5 * w - float(s) * x, yl); float r = length(q), a = atan(q.y, q.x); float fr = max(fwidth(r), 1e-5);
    for (int n = 0; n < 4; n++) { float R = 0.13 + 0.115 * float(n); R *= 1.0 - 0.10 * abs(sin(a * 6.0)); layers += clamp((R - r) / fr + 0.5, 0.0, 1.0) * 0.8; thread = max(thread, line(r - R + 0.010, 0.0009, fr)); } }
  // the tape on every edge
  float hem = min(0.5 * w - abs(x), min(yl, 9.0)); float fh = max(fwidth(hem), 1e-5); float tape = clamp((0.034 - hem) / fh + 0.5, 0.0, 1.0); dye = mix(dye, tint[3], tape); layers += tape * 1.5; thread = max(thread * (1.0 - tape), line(hem - 0.028, 0.0012, fh));
}`;
  const THIN = COMMON + CLOTH + `
out vec4 o; void main() { vec3 dye; float n, t; made(dye, n, t); vec3 v = normalize(place - eye.xyz), m = normalize(cross(across, down)); float slant = 1.0 / max(abs(dot(v, m)), 0.22); o = vec4(pow(dye, vec3(0.55 * n * mix(1.0, slant, 0.5))) * 0.86, 1.0); }`;
  const FRAGMENT = COMMON + CLOTH + `
uniform sampler2D through; out vec4 o;
void main() {
  vec3 dye; float n, t; made(dye, n, t);
  vec3 m = normalize(cross(across, down)), v = normalize(eye.xyz - place); if (dot(m, v) < 0.0) m = -m;
  vec3 X = normalize(across), Y = normalize(down);
  // creases that run out of the corners, and the small unevenness of thin cloth
  float w = 4.6; vec2 c = vec2(st.x * 4.6, st.y * 3.3);
  float bx = noise(c * vec2(9.0, 3.0)) - noise(c * vec2(9.0, 3.0) + vec2(0.35, 0.0)), by = noise(c * vec2(4.0, 7.0) + 9.0) - noise(c * vec2(4.0, 7.0) + vec2(9.0, 9.35));
  m = normalize(m + 0.16 * bx * X + 0.12 * by * Y);
  vec3 SUN = normalize(vec3(0.55, 0.75, -0.62)), KEY = normalize(vec3(-0.5, 0.7, 0.75));
  vec3 thru = texture(through, gl_FragCoord.xy * pixel).rgb;
  float back = 0.5 + 0.5 * max(dot(-m, SUN), -0.4);
  vec3 lit = thru * mix(vec3(0.30, 0.40, 0.56), vec3(1.38, 1.24, 1.02), smoothstep(0.30, 1.0, back));
  float sky = 0.5 + 0.5 * m.y; float key = max(dot(m, KEY), 0.0);
  float two = clamp(1.0 - dot(thru, vec3(0.34)) / max(dot(pow(dye, vec3(0.55)) * 0.86, vec3(0.34)), 0.05), 0.0, 1.0); lit += dye * two * 0.10; lit += dye * (0.03 + 0.12 * sky + 0.20 * key) ;
  vec3 h = normalize(KEY + v); float hx = dot(h, X), hy = dot(h, Y), hn = max(dot(h, m), 1e-3);
  float satin = exp(-(hx * hx / 0.05 + hy * hy / 0.09) / (hn * hn)); lit += 0.12 * satin * vec3(1.0, 0.98, 0.95);
  float f = pow(1.0 - max(dot(m, v), 0.0), 4.0); lit += 0.22 * f * vec3(0.8, 0.92, 1.0);
  // ripstop: a heavier thread both ways
  vec2 q = c / 0.019, fq = fwidth(q); vec2 rip = 1.0 - smoothstep(vec2(0.0), vec2(0.10) + fq, abs(fract(q) - 0.5)); float far = clamp(1.0 - 1.6 * max(fq.x, fq.y), 0.0, 1.0); lit *= 1.0 - 0.10 * max(rip.x, rip.y) * far;
  lit = mix(lit, vec3(0.93, 0.9, 0.84) * (0.35 + 0.5 * key + 0.3 * sky), t * 0.75);
  lit = lit * 1.05; lit = lit / (1.0 + max(lit - 0.75, 0.0) * 0.55);
  o = vec4(pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;
  // The ring in each corner and the rope that holds it
  const RIGV = COMMON + `in vec2 uv; void main() { gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;
  const RIG = COMMON + `
uniform vec4 clew[2]; uniform float scale; out vec4 o; // where each ring is and where its rope goes, in pixels
vec4 over(vec4 a, vec4 b) { return a + b * (1.0 - a.a); }
void main() {
  vec4 c = vec4(0.0); vec3 L = normalize(vec3(-0.45, 0.7, 0.55));
  for (int i = 0; i < 2; i++) {
    vec2 p = (gl_FragCoord.xy - clew[i].xy) / scale, d = normalize(clew[i].zw - clew[i].xy); vec2 n = vec2(-d.y, d.x);
    float r = length(p), R = 0.028, W = 0.0085, e = 1.0 / scale;
    float t = clamp((r - R) / W, -1.0, 1.0), z = sqrt(max(1.0 - t * t, 0.0)); vec3 m = vec3(p / max(r, 1e-4) * t, z); float a = clamp((W - abs(r - R)) / e + 0.5, 0.0, 1.0);
    float g = dot(m, L); vec3 steel = mix(vec3(0.16, 0.22, 0.30), vec3(0.93, 0.96, 1.0), smoothstep(-0.15, 0.75, g + 0.25 * sin(m.y * 7.0))) + pow(max(g, 0.0), 40.0);
    vec4 ring = vec4(steel, 1.0) * a;
    float along = dot(p, d) - R * 0.86, side = dot(p, n), H = 0.0135, s = side / H, k = sqrt(max(1.0 - s * s, 0.0)); float b = clamp((H - abs(side)) / e + 0.5, 0.0, 1.0) * clamp(along / e + 0.5, 0.0, 1.0);
    vec3 rm = vec3(n * s, k); float lamp = 0.30 + 0.75 * max(dot(rm, L), 0.0);
    vec2 w = vec2(along / 0.020, asin(clamp(s, -1.0, 1.0)) * 1.15); float q1 = fract(w.x + w.y), q2 = fract(w.x - w.y); float strand = min(abs(q1 - 0.5), abs(q2 - 0.5)); vec3 col = mix(vec3(0.92, 0.90, 0.84), vec3(0.80, 0.16, 0.05), step(0.80, fract((w.x + w.y) * 0.25)));
    col *= lamp * (0.62 + 0.55 * smoothstep(0.0, 0.32, strand)); vec4 rope = vec4(col, 1.0) * b;
    c = over(over(rope, ring), c);
  }
  o = vec4(pow(max(c.rgb / max(c.a, 1e-4), 0.0), vec3(1.0 / 2.2)) * c.a, c.a);
}`;

  function start(box) {
    const img = box.querySelector("img"), knob = box.querySelector("button");
    if (!img) return;
    let canvas, gl, look, waking = false, failed = false, running = 0, last = 0, late = 0, idle = 0, spare = 0, blown = 0, sweep = null;
    let home, at, was, force, free, A, B, R, S, wind = BREEZE, gust = null, drag = EVEN, shown = [0, 0, WIDE, TALL];

    const fail = () => { failed = true; if (knob) knob.hidden = true; };

    function lay() {
      home = rested();
      at = home.slice(); was = home.slice(); force = new Float32Array(N * 3); free = new Float32Array(N).fill(1);
      for (let i = 0; i < COLS; i++) free[i] = 0;
      free[N - COLS] = free[N - 1] = 0;
      const all = links(), n = all.length;
      A = new Uint16Array(n); B = new Uint16Array(n); R = new Float32Array(n); S = new Float32Array(n);
      all.forEach(([a, b, l, s], i) => { A[i] = a; B[i] = b; R[i] = l; S[i] = s; });
    }

    function push(dt) {
      force.fill(0);
      for (let j = 0; j + 1 < ROWS; j++) for (let i = 0; i + 1 < COLS; i++) {
        const a = 3 * (j * COLS + i), b = a + 3, c = a + 3 * COLS, d = c + 3;
        const ex = at[d] - at[a], ey = at[d + 1] - at[a + 1], ez = at[d + 2] - at[a + 2], fx = at[b] - at[c], fy = at[b + 1] - at[c + 1], fz = at[b + 2] - at[c + 2];
        let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const s = Math.hypot(nx, ny, nz) + 1e-9;
        let wx = wind[0], wy = wind[1], wz = wind[2];
        if (gust) { const dx = at[a] - gust.x, dy = at[a + 1] - gust.y, g = Math.exp(-(dx * dx + dy * dy) / 0.35); wx += gust.u * g; wy += gust.v * g; wz += gust.w * g; }
        const q = 1 / (4 * dt); let vx = 0, vy = 0, vz = 0; for (const k of [a, b, c, d]) { vx += at[k] - was[k]; vy += at[k + 1] - was[k + 1]; vz += at[k + 2] - was[k + 2]; }
        const p = ((wx - vx * q) * nx + (wy - vy * q) * ny + (wz - vz * q) * nz) / s * 0.5 / 4 * 150; nx *= p; ny *= p; nz *= p;
        for (const k of [a, b, c, d]) { force[k] += nx; force[k + 1] += ny; force[k + 2] += nz; }
      }
    }
    function step(dt) {
      push(dt); const keep = Math.exp(-drag * dt), G = -1.2 * dt * dt, F = dt * dt / 0.0042;
      for (let i = 0; i < N; i++) { const k = 3 * i; if (!free[i]) continue;
        for (let c = 0; c < 3; c++) { const x = at[k + c], v = (x - was[k + c]) * keep; was[k + c] = x; at[k + c] = x + v + force[k + c] * F * 0.05 + (c === 1 ? G : 0); } }
      const h = 1 / (dt * dt);
      for (let n = 0; n < A.length; n++) { const i = A[n], j = B[n], wi = free[i], wj = free[j]; if (!(wi + wj)) continue; const a = 3 * i, b = 3 * j;
        const x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], l = Math.sqrt(x * x + y * y + z * z) + 1e-9;
        let e = l - R[n]; const s = S[n] * h * 0.002; const d = e / l / (wi + wj + s); at[a] += x * d * wi; at[a + 1] += y * d * wi; at[a + 2] += z * d * wi; at[b] -= x * d * wj; at[b + 1] -= y * d * wj; at[b + 2] -= z * d * wj; }
    }

    function program(v, f) {
      const p = gl.createProgram();
      for (const [kind, source] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "uv");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "the sail's drawing would not build");
      const out = { p };
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); out[n] = gl.getUniformLocation(p, n); }
      return out;
    }

    function plane(w, h, inside, shape, kind, near) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, shape, kind, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, near ? gl.NEAREST : gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return t;
    }

    function build() {
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
      if (!gl) throw new Error("no WebGL 2");
      canvas.addEventListener("webglcontextlost", () => { fail(); rest(); canvas.remove(); });
      lay();
      look = { thin: program(VERTEX, THIN), full: program(VERTEX, FRAGMENT), rig: program(RIGV, RIG) };
      // The net is drawn five times finer than it is worked out, as one smooth surface through its points.
      const U = 240, V = 160, uv = new Float32Array((U + 1) * (V + 1) * 2), id = new Uint32Array(U * V * 6);
      let n = 0;
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { uv[n++] = i / U; uv[n++] = j / V; }
      n = 0;
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; for (const k of [a, c, b, b, c, d]) id[n++] = k; }
      look.count = n;
      const flat = (data) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
      look.whole = flat(new Float32Array([0, 0, 2, 0, 0, 2]));
      look.net = flat(uv);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW);
      look.points = plane(COLS, ROWS, gl.RGBA32F, gl.RGBA, gl.FLOAT, true);
      look.four = new Float32Array(N * 4);
      look.light = gl.createFramebuffer(); look.many = gl.createFramebuffer(); look.store = gl.createRenderbuffer();
      const linear = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
      gl.useProgram(look.thin.p); gl.uniform3fv(look.thin.tint, ["#fff8ec", "#ff4a1c", "#ffb21f", "#16357a"].flatMap(linear));
      gl.useProgram(look.full.p); gl.uniform3fv(look.full.tint, ["#fff8ec", "#ff4a1c", "#ffb21f", "#16357a"].flatMap(linear));
      img.after(canvas);
      fit();
    }

    const wake = () => { if (!waking) { waking = true; try { build(); } catch { fail(); canvas?.remove(); } } };

    function fit() {
      if (!look) return;
      const { width, height } = box.getBoundingClientRect(), dense = Math.min(devicePixelRatio || 1, 2);
      if (!width || !height) return;
      const w = canvas.width = Math.round(width * dense), h = canvas.height = Math.round(height * dense);
      if (look.through) gl.deleteTexture(look.through);
      look.through = plane(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, look.light);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, look.through, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, look.store);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, look.many);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, look.store);
      gl.viewport(0, 0, w, h);
      // The same part of the sky that `object-fit: cover` shows of the picture.
      const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100), s = Math.max(width / WIDE, height / TALL) / 2;
      const a = width / s / 2, b = height / s / 2;
      shown = [(WIDE - a) * (2 * px - 1), (TALL - b) * (1 - 2 * py), a, b];
      const ring = (p) => { const z = EYE[2] - p[2]; return [((p[0] - EYE[0]) / z - shown[0]) / a, ((p[1] - EYE[1]) / z - shown[1]) / b].map((v, i) => (v + 1) / 2 * [w, h][i]); };
      const one = h * TALL / b, l = ring(LEFT), r = ring(RIGHT);
      l[0] += 0.012 * one; r[0] -= 0.012 * one;
      gl.useProgram(look.rig.p);
      gl.uniform4fv(look.rig.clew, [...l, l[0] - one * 0.63, l[1] - one * 0.27, ...r, r[0] + one * 0.63, r[1] - one * 0.10]);
      gl.uniform1f(look.rig.scale, one);
      for (const p of [look.thin, look.full]) {
        gl.useProgram(p.p);
        gl.uniform1i(p.cloth, 0);
        gl.uniform4f(p.eye, ...EYE, 0);
        gl.uniform4f(p.view, ...shown);
        gl.uniform2f(p.size, COLS, ROWS);
      }
      gl.uniform1i(look.full.through, 1);
      gl.uniform2f(look.full.pixel, 1 / w, 1 / h);
    }

    function draw() {
      const four = look.four, w = canvas.width, h = canvas.height;
      for (let i = 0; i < N; i++) { four[4 * i] = at[3 * i]; four[4 * i + 1] = at[3 * i + 1]; four[4 * i + 2] = at[3 * i + 2]; }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, look.points);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.FLOAT, four);
      const cloth = (p) => { gl.useProgram(p.p); gl.bindVertexArray(look.net); gl.drawElements(gl.TRIANGLES, look.count, gl.UNSIGNED_INT, 0); };
      // First the light that comes through, however many times the cloth lies over itself; then the side that is seen.
      gl.bindFramebuffer(gl.FRAMEBUFFER, look.many);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.DST_COLOR, gl.ZERO);
      cloth(look.thin);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, look.light);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, look.through);
      cloth(look.full);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(look.rig.p);
      gl.bindVertexArray(look.whole);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function rest() {
      cancelAnimationFrame(running);
      running = 0;
      gust = sweep = null;
      if (at) { at.set(home); was.set(home); }
      box.removeAttribute("data-live");
    }

    function frame(t) {
      const gone = (t - last) / 1000;
      late += (Math.min(0.5, gone) - late) * 0.08;
      if (late > SLOW) { fail(); return rest(); }
      last = t;
      idle += Math.min(gone, 0.05);
      spare = Math.min(spare + gone, 0.034);
      // A gust passes; then the breeze has the sail back, a little more surely each moment, until it lies as it did.
      const back = Math.max(0, idle - 0.9) / 1.9, hold = Math.min(1, back) ** 2 * 0.022;
      drag = EVEN + 5 * Math.min(1, back);
      while (spare >= STEP) {
        spare -= STEP;
        if (sweep) { sweep.at += STEP / 0.5; if (sweep.at >= 1) sweep = null; else { gust = { x: sweep.way * (sweep.at * 1.9 - 0.95), y: 0.25, u: 6 * sweep.way, v: 2.8, w: -2.6 }; idle = 0; } }
        else if (gust) { const k = Math.exp(-STEP / 0.16); gust.u *= k; gust.v *= k; gust.w *= k; }
        step(STEP);
        if (hold) for (let i = 0; i < N * 3; i++) { const d = (home[i] - at[i]) * hold; at[i] += d; was[i] += d; }
      }
      if (idle > 3.2) return rest();
      draw();
      box.setAttribute("data-live", "");
      box.setAttribute("data-known", "");
      running = requestAnimationFrame(frame);
    }

    /** Wind of (u, v, w) at a place on the sail, on top of the breeze. */
    function blow(x, y, u, v, w) {
      if (failed || calm.matches) return;
      wake();
      if (failed) return;
      const k = Math.min(1, 9 / Math.hypot(u, v, w));
      gust = { x, y, u: u * k, v: v * k, w: w * k };
      idle = 0;
      if (!running) { late = spare = 0; last = performance.now(); running = requestAnimationFrame(frame); }
    }

    // A pointer that moves is wind that way, and a press blows from behind. A finger may still scroll the page.
    let from = null;
    const where = (e) => { const r = box.getBoundingClientRect(), z = EYE[2] - 0.6; if (!look) wake(); return [(shown[0] + ((e.clientX - r.left) / r.width * 2 - 1) * shown[2]) * z, EYE[1] + (shown[1] + (1 - (e.clientY - r.top) / r.height * 2) * shown[3]) * z]; };
    box.addEventListener("pointermove", (e) => {
      if (failed || calm.matches || e.target.closest("a, button")) return;
      const [x, y] = where(e), t = e.timeStamp;
      if (from && from.id === e.pointerId && t - from.t < 120 && t > from.t) {
        const h = Math.max(8, t - from.t) / 1000, u = (x - from.x) / h, v = (y - from.y) / h, s = Math.hypot(u, v);
        if (s > 0.25) blow(x, y, u * 1.3, v * 0.9, -0.35 * Math.min(s, 6));
      }
      from = { x, y, t, id: e.pointerId };
    });
    box.addEventListener("pointerdown", (e) => { if (e.button || calm.matches || failed || e.target.closest("a, button")) return; const [x, y] = where(e); from = { x, y, t: e.timeStamp, id: e.pointerId }; if (e.pointerType === "mouse") blow(x, y, 0, 1, 6); });
    box.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse" && from?.id === e.pointerId && !e.target.closest("a, button")) blow(from.x, from.y, 1.5, 1, 6); from = null; });
    for (const k of ["pointerleave", "pointercancel"]) box.addEventListener(k, () => { from = null; });

    // From the button: a gust that travels the whole sail, first one way and then the other. The arrows choose the way.
    const across = (way) => { blow(-0.95 * way, 0.25, 6 * way, 1, -2); if (running) sweep = { way, at: 0 }; };
    if (knob) {
      knob.hidden = calm.matches;
      knob.addEventListener("click", () => { blown = blown > 0 ? -1 : 1; across(blown); });
      knob.addEventListener("keydown", (e) => {
        const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!way) return;
        e.preventDefault();
        across(way);
      });
    }

    new ResizeObserver(() => { if (look && !failed) { rest(); fit(); } }).observe(box);
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && look) rest(); }).observe(box);
    calm.addEventListener("change", () => { if (knob) knob.hidden = calm.matches; if (calm.matches) rest(); });
    addEventListener("pagehide", (e) => { rest(); if (!e.persisted) gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
    // For tools/capture-live-still.mjs: the sail at rest, drawn by the script and not by the picture.
    box.addEventListener("sail:rest", () => { wake(); if (!failed) { draw(); box.setAttribute("data-live", ""); } });

  }

  for (const box of document.querySelectorAll(".sail")) start(box);
})();
