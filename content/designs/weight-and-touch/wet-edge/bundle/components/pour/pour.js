// SPDX-License-Identifier: Apache-2.0
// Pull at the enamel and it is pushed about; pull past its edge and a thread of it comes away, thins, snaps and runs back. Nothing moves until it is pulled.
//
// Markup: pour.html. Each .pour holds a picture of the paint as it lies, which this script draws again and lets a pointer drag
// about. A button inside it, if there is one, pulls a thread from the keyboard. Without this script, or WebGL 2, or with less
// motion asked for, the picture stays as it is.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const SLOW = 0.07; // seconds to a frame: a device that takes longer keeps the picture

  // The picture is one tall and ASPECT across, and y goes down. How far the paint has been dragged is kept on a coarse net.
  const ASPECT = 2400 / 1148, GW = 240, GH = 115, FAR = 0.62; // a thread longer than FAR snaps
  const DYES = ["#1230d8", "#d9c4ff", "#0a1670"]; // cobalt, and the two veins that were poured with it

  const V = `#version 300 es
in vec2 a; out vec2 v; void main() { v = vec2(a.x, 1.0 - a.y); gl_Position = vec4(a * 2.0 - 1.0, 0.0, 1.0); }`;
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 v; const float ASPECT = 2400.0 / 1148.0;
`;
  // The pour as it lies: a rope of enamel laid down in folds, the oldest lowest. Out: its height, its slopes, how shut in it is.
  const HOME = HEAD + `
uniform vec4 crop; layout(location = 0) out vec4 o; layout(location = 1) out vec4 look;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise(float x) { float i = floor(x), f = x - i; f = f*f*(3.0-2.0*f); return mix(hash(i), hash(i + 1.0), f) * 2.0 - 1.0; }
float H, shut; vec2 g; vec2 veins;
// One rope of paint: v points from its middle line outward, d is how far out this point is, r its radius, k its age from 0 to 1.
void rope(vec2 v, float d, float r, float k, float up, float along) {
  float x = abs(d) / r; if (x >= 1.0) { if (up + 0.02 > H) shut = min(shut, mix(0.30, 1.0, smoothstep(0.98, 1.45, x))); return; }
  float y = sqrt(1.0 - x * x), m = r * mix(0.55, 0.90, smoothstep(0.0, 0.8, k)), h = up + m * y; if (h <= H) return;
  shut = 1.0 - 0.7 * smoothstep(0.80, 0.97, x) * smoothstep(0.01, 0.04, H); H = h; g = -v * m * (d / r) / max(y, 0.10) / r;
  float s = d / r, wob = 0.10 * noise(along * 0.42 + 40.0), a = 0.048 + 0.030 * noise(along * 0.5 + 9.0), b = 0.026 + 0.030 * noise(along * 0.4 + 5.0);
  veins = vec2(smoothstep(0.045, -0.045, abs(s + 0.08 + wob) - a), 0.7 * smoothstep(0.045, -0.045, abs(s - 0.46 + wob * 0.5) - b));
}
float level(float n) { return mix(1.09, 0.205, pow(n / 11.0, 0.93)); }
void main() {
  vec2 p = (crop.xy + v * crop.zw) * vec2(ASPECT, 1.0); H = 0.0; shut = 1.0; g = vec2(0.0); veins = vec2(0.0);
  // the pool it has run into
  vec2 z = vec2(1.10, 0.50), u = (p - vec2(1.96, 1.08)) / z; float len = max(length(u), 1e-3), an = atan(u.y, u.x), e = 1.0 - len + 0.05 * sin(an * 3.0 + 0.8) + 0.028 * sin(an * 7.0 + 2.0);
  if (e > 0.0) { float i = min(e / 0.15, 1.0), c = sqrt(1.0 - (1.0 - i) * (1.0 - i)); H = 0.066 * c; g = -u / len / z * 0.066 * (1.0 - i) / max(c, 0.10) / 0.15; }
  // Five folds that turn on the left: two straight runs and the half circle between them. On the right they go out of sight.
  for (float n = 1.0; n < 10.0; n += 2.0) {
    float y0 = level(n), y1 = level(n + 1.0), r = (y0 - y1) * 0.5, end = 1.165 + 0.085 * sin(n * 1.9 + 0.55) + 0.05 * smoothstep(7.0, 9.0, n);
    float lean = 0.055 * sin(n * 2.3 + 1.0); vec2 q = vec2(p.x - end, p.y - (p.x - 2.05) * lean - 0.010 * sin(p.x * 5.0 + n) - (y0 + y1) * 0.5);
    vec2 w = vec2(min(q.x, 0.0), q.y); float l = max(length(w), 1e-4), turn = r * abs(atan(w.y, -w.x)) + max(q.x, 0.0);
    float age = (n + 0.5 - 0.5 * clamp(q.y / r, -1.0, 1.0)) / 11.0; vec2 out_ = w / l; out_.x -= out_.y * lean;
    rope(out_, l - r, mix(0.098, 0.066, smoothstep(0.0, 1.0, age)), age, mix(0.020, 0.125, age), sign(w.y) * turn * 6.0 + n * 20.0);
  }
  // and the stream coming in over the top, round one wide bend
  { vec2 q = vec2(1.60 - p.x, p.y - level(11.0) + 0.20 - 0.004 * sin(p.x * 5.0)), w = max(q, 0.0); float l = max(length(w), 1e-4), high = max(-q.y, 0.0); vec2 out_ = vec2(-w.x, w.y) / l; rope(out_, l - 0.20 + 0.10 * high * high, 0.066 - 0.016 * smoothstep(0.0, 0.3, high), 1.0, 0.125 + 0.10 * high, (atan(w.x, w.y) * 0.2 + high - max(-q.x, 0.0)) * 6.0); }
  g *= min(1.0, 3.2 / max(length(g), 1e-4)); o = vec4(H, g, shut); look = vec4(veins, 0.0, 1.0);
}`;
  const MELT = HEAD + `
uniform sampler2D home, veins; uniform vec4 crop; layout(location = 0) out vec4 o; layout(location = 1) out vec4 look;
void main() { vec2 p = crop.xy + v * crop.zw, st = gl_FragCoord.xy / vec2(textureSize(home, 0)); float R = 0.0058 + 0.023 * smoothstep(0.40, 1.02, p.y); vec4 a = vec4(0), b = vec4(0); float n = 0.0, far = 0.0;
  for (int y = -6; y <= 6; y++) for (int x = -6; x <= 6; x++) { vec2 k = vec2(x, y) / 6.0; float w = exp(-dot(k, k) * 2.2); vec2 q = st + k * R * vec2(1.0 / ASPECT, 1.0) / abs(crop.zw); vec4 t = texture(home, q); a += t * w; far += dot(t.yz, t.yz) * w; b += texture(veins, st + k * R * 0.14 * vec2(1.0 / ASPECT, 1.0) / abs(crop.zw)) * w; n += w; }
  o = a / n; look = b / n; look.b = clamp(far / n - dot(o.yz, o.yz), 0.0, 1.0); } // the last: how sharply two folds meet here`;
  const SHOW = HEAD + `
uniform sampler2D home, moved, veins, soft; uniform vec4 crop; uniform vec2 pixel; uniform vec3 dye[3]; uniform vec4 line[4], girths[4]; out vec4 o;
const vec2 NET = vec2(240.0, 115.0);
vec4 w(float t) { float s = 1.0 - t; return vec4(s*s*s, 3.0*t*t*t - 6.0*t*t + 4.0, 3.0*s*s*s - 6.0*s*s + 4.0, t*t*t) / 6.0; }
vec4 dw(float t) { float s = 1.0 - t; return vec4(-s*s, 3.0*t*t - 4.0*t, -3.0*s*s + 4.0*s, t*t) * 0.5; }
// How far the paint here has been pulled (xy) and lifted (z), and how that changes across and down: one smooth surface through the net.
void pull(vec2 p, out vec3 m, out vec3 mx, out vec3 my) {
  vec2 g = p * NET - 0.5, f = fract(g); ivec2 i = ivec2(floor(g)), top = ivec2(NET) - 1; vec4 a = w(f.x), b = w(f.y), da = dw(f.x), db = dw(f.y); m = mx = my = vec3(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 t = texelFetch(moved, clamp(i + ivec2(x - 1, y - 1), ivec2(0), top), 0); vec3 k = vec3(t.xy, t.z + t.w); m += k * a[x] * b[y]; mx += k * da[x] * b[y]; my += k * a[x] * db[y]; }
  mx *= NET.x / ASPECT; my *= NET.y;
}
vec2 from(vec2 q) { return (q - texture(soft, q).xy / vec2(ASPECT, 1.0) - crop.xy) / crop.zw; }
float box(vec2 p, vec2 c, vec2 h, vec2 s) { vec2 d = smoothstep(s, -s, abs(p - c) - h); return d.x * d.y; }
vec3 room(vec3 r) { // a dark studio with a long window, a strip lamp and a pale ceiling
  vec2 p = r.xy / (1.0 + max(r.z, -0.6)); vec3 c = mix(vec3(0.05, 0.04, 0.12), vec3(0.40, 0.36, 0.62), smoothstep(0.8, -0.9, p.y));
  c = mix(c, vec3(0.14, 0.05, 0.24), smoothstep(0.45, -0.25, r.z)); // low down it sees the board it lies on
  c += vec3(30.0) * box(p, vec2(-0.12, -0.46), vec2(0.42, 0.095), vec2(0.34, 0.042)); c += vec3(3.2, 3.0, 3.6) * box(p, vec2(0.52, -0.20), vec2(0.03, 0.22), vec2(0.045, 0.20)); return c + vec3(1.3, 0.8, 1.5) * box(p, vec2(0.10, 0.74), vec2(0.45, 0.04), vec2(0.30, 0.10)); }
// How thick a pulled strand is, s along it: broad where it leaves the paint, thin, and round at its end.
float girth(float s, int i) {
  vec4 z = girths[i]; float body = (z.z + z.y * exp(-max(s, 0.0) / 0.105)) * (i % 2 == 1 ? smoothstep(-0.02, 0.05, s) : 1.0) * step(s, z.x) * step(1e-4, z.x);
  float bead = sqrt(max(z.w * z.w - (s - z.x) * (s - z.x), 0.0)), k = clamp(z.w - z.z - z.y * exp(-z.x / 0.105), 1e-4, 0.024), e = max(k - abs(body - bead), 0.0) / k; return max(body, bead) + e * e * k * 0.25 * smoothstep(0.0, 0.004, min(body, bead)); }
// The strands: their height here, their slope.
vec4 strands(vec2 p) {
  vec4 all = vec4(0.0);
  for (int i = 0; i < 4; i++) { if (girths[i].w <= 0.0) continue; vec2 u = line[i].zw, n = vec2(-u.y, u.x), q = p - line[i].xy; float s = dot(q, u), d = dot(q, n), r = girth(s, i), rr = r * r - d * d; if (rr <= 0.0) continue;
    float a = girth(s - 0.001, i), b = girth(s + 0.001, i), z = sqrt(rr), on = i % 2 == 0 ? smoothstep(-0.03, 0.09, s) : 1.0;
    if (z * on > all.x) all = vec4(z * on, (u * (b * b - a * a) / 0.004 - n * d) / max(z, r * 0.12), (1.0 - d * d / (r * r)) * (i % 2 == 0 ? smoothstep(-0.01, 0.10, s) : 1.0)); }
  return all; }
vec4 paint(vec2 at) {
  vec3 m, mx, my; pull(at, m, mx, my); vec2 size = vec2(ASPECT, 1.0), src = (at - m.xy / size - crop.xy) / crop.zw;
  // A pulled thread is the same paint squeezed small, so it is read from a smaller copy.
  mat2 J = mat2(1.0 - mx.x, -my.x, -mx.y, 1.0 - my.y); float tight = max(length(J[0]), length(J[1])); vec4 t = textureLod(home, src, max(log2(tight), 0.0)), vein = textureLod(veins, src, max(log2(tight), 0.0));
  float far = length(m.xy), thin = 1.0 / (1.0 + 2.6 * far), there = smoothstep(0.0, 0.03, t.x), h = t.x * thin + m.z * there; vec2 g = J * t.yz * thin + vec2(mx.z, my.z) * there; vec4 pulled = strands(at * size); float top = smoothstep(0.0, 0.22, pulled.w), near = strands(at * size - vec2(0.016, 0.028)).w * (1.0 - top) * smoothstep(0.0, 0.03, t.x); // it lies on whatever is under it, and shades it
  h += pulled.x; g = mix(g, pulled.yz, top); vein.xy *= 1.0 - top; g *= min(1.0, 3.2 / max(length(g), 1e-4));
  vec3 n = normalize(vec3(-g, 1.0)), eye = normalize(vec3((at - 0.5) * vec2(-0.35, -0.25), 1.0)), r = reflect(-eye, n); float f = 0.045 + 0.55 * pow(1.0 - max(dot(n, eye), 0.0), 5.0);
  vec3 base = mix(mix(dye[0], dye[1], vein.x), dye[2], vein.y); float key = max(dot(n, normalize(vec3(-0.55, -0.62, 0.70))), 0.0), fill = 0.5 + 0.5 * n.z;
  vec3 c = base * (0.07 + 0.30 * fill + 0.95 * key) * mix(vec3(0.42, 0.40, 0.62), vec3(1.0), max(smoothstep(0.42, 1.0, t.w), top)) * (1.0 - 0.6 * smoothstep(0.0, 0.7, near)) + room(r) * f * max(smoothstep(0.012, 0.05, t.x), smoothstep(0.0, 0.006, pulled.x)) * mix(0.04, 1.0, max(smoothstep(0.62, 1.0, t.w), top) * max(smoothstep(0.42, 0.12, vein.z), top)) * (1.0 - near); c /= 1.0 + max(c - 0.8, 0.0) * 0.6;
  float a = max(smoothstep(0.004, 0.022, t.x * thin + m.z * there), smoothstep(0.08, 0.15, pulled.w)); return vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) * a, a);
}
void main() {
  vec2 at = crop.xy + v * crop.zw, px = crop.zw * pixel; vec4 c = vec4(0.0);
  c += paint(at + px * vec2(-0.375, -0.125)); c += paint(at + px * vec2(0.125, -0.375)); c += paint(at + px * vec2(0.375, 0.125)); c += paint(at + px * vec2(-0.125, 0.375)); c *= 0.25;
  // the shade it throws on the board
  float sh = 0.0; vec4 over; if (c.a < 0.996) for (int i = 1; i <= 28; i++) { float k = float(i) / 28.0; vec2 q = at + vec2(-0.039, -0.068) * k * vec2(1.0 / ASPECT, 1.0); over = strands(q * vec2(ASPECT, 1.0)); sh += smoothstep(-0.012, 0.030, textureLod(home, from(q), 1.5).x + over.x * 1.6 * step(0.08, over.w) - k * 0.05 - 0.006); }
  float dark = sh / 28.0 * 0.42 * (1.0 - c.a); o = vec4(c.rgb + vec3(0.17, 0.05, 0.32) * dark, c.a + dark);
}`;
  function start(box) {
    const img = box.querySelector("img"), knob = box.querySelector("button");
    if (!img) return;
    let canvas, gl, look, waking = false, failed = false, running = 0, last = 0, late = 0, idle = 0, snapped = 0, hand = null, way = 1;
    let shown = [0, 0, 1, 1], told, next, threads = [];

    const fail = () => { failed = true; if (knob) knob.hidden = true; };

    function program(f) {
      const p = gl.createProgram();
      for (const [kind, source] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, "a");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "the paint's drawing would not build");
      const out = { p };
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); out[n] = gl.getUniformLocation(p, n); }
      return out;
    }

    function plane(w, h, inside, kind, how) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, gl.RGBA, kind, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, how);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return t;
    }

    function build() {
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
      if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) throw new Error("no WebGL 2 with half floats");
      canvas.addEventListener("webglcontextlost", () => { fail(); rest(); canvas.remove(); });
      told = new Float32Array(GW * GH * 4); next = new Float32Array(GW * GH * 4);
      look = { home: program(HOME), melt: program(MELT), show: program(SHOW), hold: gl.createFramebuffer() };
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      look.moved = plane(GW, GH, gl.RGBA32F, gl.FLOAT, gl.NEAREST);
      look.soft = plane(GW, GH, gl.RGBA16F, gl.FLOAT, gl.LINEAR);
      gl.useProgram(look.show.p);
      gl.uniform3fv(look.show.dye, DYES.flatMap((h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2)));
      gl.uniform1i(look.show.home, 0); gl.uniform1i(look.show.moved, 1); gl.uniform1i(look.show.veins, 2); gl.uniform1i(look.show.soft, 3);
      gl.useProgram(look.melt.p);
      gl.uniform1i(look.melt.home, 0); gl.uniform1i(look.melt.veins, 2);
      img.after(canvas);
      fit();
    }

    const wake = () => { if (!waking) { waking = true; try { build(); } catch { fail(); canvas?.remove(); } } };
    const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

    /** Work out once, for a box of this size, how the paint lies in it. */
    function fit() {
      if (!look) return;
      const { width, height } = box.getBoundingClientRect(), dense = Math.min(devicePixelRatio || 1, 2);
      if (!width || !height) return;
      const w = canvas.width = Math.round(width * dense), h = canvas.height = Math.round(height * dense);
      // The same part of the board that `object-fit: cover` shows of the picture.
      const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100), s = Math.max(width / ASPECT, height), a = width / s / ASPECT, b = height / s;
      shown = [(1 - a) * px, (1 - b) * py, a, b];
      const pair = () => { const h_ = plane(w, h, gl.RGBA16F, gl.HALF_FLOAT, gl.LINEAR), v = plane(w, h, gl.RGBA8, gl.UNSIGNED_BYTE, gl.LINEAR); return [h_, v]; };
      const onto = ([p, q]) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, q, 0); };
      if (look.lies) look.lies.forEach((t) => gl.deleteTexture(t));
      look.map = null;
      gl.activeTexture(gl.TEXTURE0);
      const first = pair();
      look.lies = pair();
      gl.bindFramebuffer(gl.FRAMEBUFFER, look.hold);
      onto(first);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { fail(); return; }
      gl.viewport(0, 0, w, h);
      // Both maps are kept upside down, because the picture's y goes down and WebGL's goes up.
      const flip = [shown[0], shown[1] + shown[3], shown[2], -shown[3]];
      gl.useProgram(look.home.p);
      gl.uniform4f(look.home.crop, ...flip);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      onto(look.lies);
      bind(2, first[1]); bind(0, first[0]);
      gl.useProgram(look.melt.p);
      gl.uniform4f(look.melt.crop, ...flip);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // A drawn-out thread is the same paint made small, so both are kept in smaller sizes too.
      for (const t of look.lies) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      first.forEach((t) => gl.deleteTexture(t));
      gl.useProgram(look.show.p);
      gl.uniform4f(look.show.crop, ...shown);
      gl.uniform2f(look.show.pixel, 1 / w, 1 / h);
    }

    function draw() {
      bind(1, look.moved);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.FLOAT, told);
      bind(3, look.soft);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.FLOAT, told);
      bind(2, look.lies[1]);
      bind(0, look.lies[0]);
      gl.useProgram(look.show.p);
      string();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /** Is there paint at (x, y) as it lies? Read back once, from a small copy, the first time it is asked. */
    function painted(x, y) {
      if (!look?.lies) return false;
      if (!look.map) {
        const w = Math.max(1, canvas.width >> 2), h = Math.max(1, canvas.height >> 2), to = new Float32Array(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, look.hold);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, look.lies[0], 2);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, to);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        look.map = { w, h, to };
      }
      const { w, h, to } = look.map, i = Math.floor((x / ASPECT - shown[0]) / shown[2] * w), j = Math.floor((y - shown[1]) / shown[3] * h);
      return i >= 0 && j >= 0 && i < w && j < h && to[4 * (j * w + i)] > 0.012;
    }

    /** The hand has moved by (mx, my). Over the paint it pushes the folds about. Past their edge the paint follows less and less,
     *  and what it will not give is drawn out as a strand. */
    function tow(mx, my) {
      hand.way += Math.hypot(mx, my);
      const give = hand.over ? Math.exp(-hand.way / 0.22) : Math.exp(-Math.hypot(hand.x - hand.x0, hand.y - hand.y0) / 0.085);
      drag(hand.cx, hand.cy, mx * give, my * give);
      hand.cx += mx * give; hand.cy += my * give; hand.x += mx; hand.y += my;
      if (hand.over) { if (!painted(hand.x, hand.y)) Object.assign(hand, { over: false, x0: hand.x, y0: hand.y, cx: hand.x, cy: hand.y }); return; }
      const dx = hand.x - hand.x0, dy = hand.y - hand.y0, l = Math.hypot(dx, dy) || 1;
      if (!hand.thread) { threads.push(hand.thread = {}); if (threads.length > 2) threads.shift(); }
      Object.assign(hand.thread, { x: hand.x0, y: hand.y0, u: dx / l, v: dy / l, long: l, since: 0 });
    }
    /** How far along its strand the paint's edge has been pulled: the strand begins there. */
    function edge(t) {
      let far = 0;
      for (let s = 0.006; s < 0.3; s += 0.006) {
        const x = t.x + t.u * s, y = t.y + t.v * s, a = Math.round(x / ASPECT * GW - 0.5), b = Math.round(y * GH - 0.5);
        if (a < 0 || b < 0 || a >= GW || b >= GH) break;
        const k = 4 * (b * GW + a);
        if (!painted(x - told[k], y - told[k + 1])) break;
        far = s;
      }
      return Math.min(t.long, far - 0.085);
    }
    const grab = (x, y, more) => { hand = { x, y, x0: x, y0: y, cx: x, cy: y, way: 0, over: painted(x, y), ...more }; };

    /** Where every strand is now. Held, it is one; parted, one end runs back and the other gathers into a drop, which follows it. */
    function string() {
      const at = new Float32Array(16), size = new Float32Array(16), ease = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
      threads.forEach((t, n) => {
        const at_ = edge(t); t.given = t.given === undefined ? at_ : t.given + (at_ - t.given) * 0.5; // eased, for the net is coarse
        const thin = 0.027 / (1 + 3 * t.long), full = ease(0.07, 0.17, t.long), put = (i, from, l, base, mid, bead) => { bead = Math.max(bead, 1.06 * (mid + base * Math.exp(-l / 0.105))); at.set([t.x + t.u * from, t.y + t.v * from, t.u, t.v], i * 4); size.set([l, base, mid, bead], i * 4); };
        if (!t.since) return put(2 * n, t.given, t.long - t.given, 0.026 * full, thin * full, 0.0195 * full);
        const back = Math.exp(-t.since * 3.6), stub = (t.long - t.given) * 0.5 * back, still = full * ease(0.015, 0.10, stub), fat = 1 - back;
        put(2 * n, t.given, stub, 0.026 * still, (thin + 0.012 * fat) * still, (thin + 0.004 + 0.012 * fat) * still);
        const gone = ease(0.30, 1.5, t.since), tip = t.long * (1 - gone), tail = Math.min(tip, t.long * 0.45 * Math.exp(-t.since * 10)), here = full * ease(0.0, 0.09, tip);
        put(2 * n + 1, tip - tail, tail, 0, thin * here, (0.0195 + 0.0125 * ease(0, 0.25, t.since)) * here);
      });
      gl.uniform4fv(look.show.line, at); gl.uniform4fv(look.show.girths, size);
    }

    /** Drag what lies at (x, y) along by (mx, my). Each point of the net then says where the paint now on it came from. */
    function drag(x, y, mx, my) {
      const n = Math.max(1, Math.ceil(Math.hypot(mx, my) / 0.012)), wide = 0.085, reach = 0.25;
      mx /= n; my /= n;
      for (let s = 0; s < n; s++) {
        const cx = x + mx * (s + 0.5), cy = y + my * (s + 0.5);
        const i0 = Math.max(0, Math.floor((cx - reach) / ASPECT * GW)), i1 = Math.min(GW - 1, Math.ceil((cx + reach) / ASPECT * GW)), j0 = Math.max(0, Math.floor((cy - reach) * GH)), j1 = Math.min(GH - 1, Math.ceil((cy + reach) * GH));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const px = (i + 0.5) / GW * ASPECT, py = (j + 0.5) / GH, r = ((px - cx) ** 2 + (py - cy) ** 2) / (wide * wide), w = Math.exp(-r), k = 4 * (j * GW + i);
          const gx = Math.min(GW - 1.001, Math.max(0, (px - mx * w) / ASPECT * GW - 0.5)), gy = Math.min(GH - 1.001, Math.max(0, (py - my * w) * GH - 0.5)), a = Math.floor(gx), b = Math.floor(gy), u = gx - a, v = gy - b, q = 4 * (b * GW + a);
          for (let c = 0; c < 3; c++) next[k + c] = (told[q + c] * (1 - u) + told[q + 4 + c] * u) * (1 - v) + (told[q + 4 * GW + c] * (1 - u) + told[q + 4 * GW + 4 + c] * u) * v;
          next[k] += mx * w; next[k + 1] += my * w;
          // the finger lies in a hollow and pushes a lip up before it
          const ahead = ((px - cx) * mx + (py - cy) * my) / (Math.hypot(mx, my) * wide + 1e-9);
          next[k + 2] += (0.0012 * ahead * w - 0.0010 * Math.exp(-r * 2.5)) * Math.min(1, Math.hypot(mx, my) / 0.006);
        }
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = 4 * (j * GW + i); told[k] = next[k]; told[k + 1] = next[k + 1]; told[k + 2] = Math.max(-0.05, Math.min(0.04, next[k + 2])); }
      }
    }

    /** The paint runs back by itself: hardly at all while it is held, then all at once when the thread has snapped. */
    function run(h) {
      const back = snapped ? Math.exp(-h * (0.3 + 3.8 * Math.min(1, snapped / 0.6) ** 2)) : hand ? 1 : Math.exp(-h * 0.5), level = Math.exp(-h * (hand ? 1.2 : 2.6));
      for (let k = 0; k < GW * GH * 4; k += 4) if (told[k] || told[k + 1] || told[k + 2]) { told[k] *= back; told[k + 1] *= back; told[k + 2] *= level; }
      for (const t of threads) if (t !== hand?.thread) t.since += h;
      threads = threads.filter((t) => t.since < 1.6);
    }

    function rest() {
      cancelAnimationFrame(running);
      running = 0;
      hand = null;
      threads = [];
      snapped = 0;
      told?.fill(0);
      box.removeAttribute("data-live");
    }

    function frame(t) {
      const gone = (t - last) / 1000;
      late += (Math.min(0.5, gone) - late) * 0.08;
      if (late > SLOW) { fail(); return rest(); }
      last = t;
      const h = Math.min(0.034, Math.max(0.001, gone));
      if (hand?.path) { // the keyboard's own pull
        const p = hand, was = p.at;
        p.at = Math.min(1, was + h / 0.62);
        const e = (v) => v * v * (3 - 2 * v), k = e(p.at) - e(was);
        tow(p.path[0] * k, p.path[1] * k);
        if (p.at >= 1) hand = null;
      }
      if (!hand) { idle += h; if (!snapped && idle > 0.12) snapped = 1e-3; }
      if (snapped) snapped += h;
      run(h);
      if (hand && !hand.over && Math.hypot(hand.x - hand.x0, hand.y - hand.y0) > FAR) { snapped = 1e-3; hand = null; idle = 0; }
      if (idle > 2.9) return rest();
      draw();
      box.setAttribute("data-live", "");
      box.setAttribute("data-known", "");
      running = requestAnimationFrame(frame);
    }

    function begin() {
      if (failed || calm.matches) return false;
      wake();
      if (failed) return false;
      idle = snapped = 0;
      if (!running) { late = 0; last = performance.now(); running = requestAnimationFrame(frame); }
      return true;
    }

    // Press and pull. A finger may still scroll the page, up and down; it pulls paint sideways.
    const where = (e) => { const r = box.getBoundingClientRect(); return [(shown[0] + (e.clientX - r.left) / r.width * shown[2]) * ASPECT, shown[1] + (e.clientY - r.top) / r.height * shown[3]]; };
    box.addEventListener("pointerdown", (e) => {
      if (e.button || e.target.closest("a, button") || failed || calm.matches) return;
      wake();
      const [x, y] = where(e);
      grab(x, y, { id: e.pointerId, dry: !painted(x, y) });
    });
    box.addEventListener("pointermove", (e) => {
      if (hand?.id !== e.pointerId || hand.path) return;
      const [x, y] = where(e), mx = x - hand.x, my = y - hand.y;
      if (hand.dry) { if (painted(x, y)) grab(x, y, { id: e.pointerId }); return; } // bare board: nothing to pull until it meets paint
      if (!mx && !my || !begin()) return;
      if (e.pointerType === "mouse" && !hand.held) { hand.held = true; box.setPointerCapture(e.pointerId); }
      tow(mx, my);
    });
    for (const k of ["pointerup", "pointercancel"]) box.addEventListener(k, (e) => { if (hand?.id === e.pointerId) hand = null; });

    // From the keyboard: Space or Enter pulls a thread out over the board, and the arrows pull it to one side or the other.
    const pull = (x, y, mx, my) => { if (begin()) grab(x, y, { path: [mx, my], at: 0 }); };
    if (knob) {
      knob.hidden = calm.matches;
      // Where there is bare board to pull it over: beside the pile, or beside the stream when the picture is cut narrow.
      const out = () => { way = -way; wake(); const left = shown[0] * ASPECT; if (left > 0.7) pull(1.40, 0.07, left + 0.07 - 1.40, 0.008 * way); else pull(1.09, 0.655, -0.38, 0.012 + 0.012 * way); };
      knob.addEventListener("click", out);
      knob.addEventListener("keydown", (e) => {
        const to = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!to) return;
        e.preventDefault();
        if (to < 0 || shown[0] * ASPECT > 0.7) out(); else pull(1.42, 0.05, 0.30, 0.006); // short of the button
      });
    }

    new ResizeObserver(() => { if (look && !failed) { rest(); fit(); } }).observe(box);
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && look) rest(); }).observe(box);
    calm.addEventListener("change", () => { if (knob) knob.hidden = calm.matches; if (calm.matches) rest(); });
    addEventListener("pagehide", (e) => { rest(); if (!e.persisted) gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
    // For tools/capture-live-still.mjs: the paint at rest, drawn by the script and not by the picture.
    box.addEventListener("pour:rest", () => { wake(); if (!failed) { draw(); box.setAttribute("data-live", ""); } });
  }

  for (const box of document.querySelectorAll(".pour")) start(box);
})();
