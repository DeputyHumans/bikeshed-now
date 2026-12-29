// SPDX-License-Identifier: Apache-2.0
// Push the magnet and the iron filings swing round to follow its field. Nothing is drawn while it lies still.
//
// Markup: field.html. Each .field holds a <picture> of the filings as they lie at first; `data-scene` on its <img> and on
// each <source> says which of the two scenes below that picture is. A button inside it, if there is one, works the magnet
// from the keyboard. Without this script, or WebGL 2, or with less motion asked for, the picture stays as it is.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const SLOW = 0.07; // seconds to a frame: a device that takes longer keeps the picture

  // Lengths are in centimetres, from the middle of the picture, with up as plus.
  const LONG = 5.4, BROAD = 1.25, POLE = LONG * 0.42, HIGH = 0.32;
  const SCENES = {
    // How much of the card the picture shows, where the magnet lies, how it is turned, and the card that is kept clear for words.
    wide: { span: [22, 10.52], at: [5.7, -0.35], turn: -24, count: 21000, clear: (x, y) => x - (0.35 + 1.15 * Math.exp(-(((y - 0.9) / 2.6) ** 2)) - 2.6 * Math.exp(-(((y + 5.8) / 1.7) ** 2)) + 0.4 * Math.sin(y * 1.3 + 0.6) + 0.22 * Math.sin(y * 4.1)), reach: [3.6, 8.8, -4.2, 4.2] },
    tall: { span: [8.6, 14.2], at: [0.35, -2.9], turn: -52, count: 11000, clear: (x, y) => 0.75 + 0.5 * Math.sin(x * 0.8 + 0.7) + 0.2 * Math.sin(x * 2.3) - y, reach: [-2.4, 2.4, -5.6, -1.9] },
  };

  const PLACE = `#version 300 es
precision highp float;
uniform vec4 view;  // left, top, and how much of each a centimetre takes
uniform float dots; // pixels to a centimetre
void put(vec2 p) { gl_Position = vec4((p.x - view.x) * view.z * 2.0 - 1.0, 1.0 - (view.y - p.y) * view.w * 2.0, 0.0, 1.0); }
const vec2 AWAY = vec2(0.80, -0.60); // the lamp is up and to the left, so a shade falls the other way
`;
  const IRON = `layout(location = 0) in vec4 iron; // where it lies, how it is turned, how far it stands up
layout(location = 1) in vec3 made; // how long, how thick, and one number of its own
`;
  const SHADE_V = PLACE + IRON + `out vec2 at; out vec3 size;
void main() {
  vec2 way = vec2(cos(iron.z), sin(iron.z)), half_ = way * made.x * 0.5 * cos(iron.w);
  vec2 a = iron.xy - half_ + AWAY * made.y * 0.9, b = iron.xy + half_ + AWAY * (made.y * 0.9 + made.x * sin(iron.w) * 0.85);
  vec2 line = b - a;
  float far = max(length(line), 1e-4), soft = made.y * 0.9 + 0.012;
  line /= far;
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  size = vec3(far * 0.5, made.y, soft);
  at = c * vec2(far * 0.5 + made.y + soft, made.y + soft);
  put((a + b) * 0.5 + line * at.x + vec2(-line.y, line.x) * at.y);
}`;
  const SHADE_F = `#version 300 es
precision highp float;
in vec2 at; in vec3 size; out vec4 color;
void main() {
  float d = length(vec2(max(abs(at.x) - size.x, 0.0), at.y)) - size.y * 0.8;
  float k = 0.42 * smoothstep(size.z, -size.z, d);
  color = vec4(vec3(0.075, 0.085, 0.03) * k, k);
}`;
  const IRON_V = PLACE + IRON + `out vec2 at; out vec2 size; flat out vec4 told;
void main() {
  vec2 way = vec2(cos(iron.z), sin(iron.z));
  size = vec2(max(made.x * 0.5 * cos(iron.w), made.y), made.y);
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  at = c * (size + 1.0 / dots);
  told = vec4(way, made.z, iron.w);
  put(iron.xy + way * at.x + vec2(-way.y, way.x) * at.y);
}`;
  const IRON_F = `#version 300 es
precision highp float;
uniform float dots;
in vec2 at; in vec2 size; flat in vec4 told; out vec4 color;
void main() {
  // A sliver, blunt at one end and drawn out at the other, with a ridge along it.
  float a = at.x / size.x;
  float thin = 0.25 + 0.55 * fract(told.z * 13.7), from = clamp((a + 0.80) / 1.80, 0.0, 1.0);
  float wide = size.y * (a < -0.80 ? mix(0.55, 1.0, (a + 1.0) / 0.20) : mix(1.0, thin, from)) * (1.0 + 0.10 * sin(a * 7.0 + told.z * 40.0));
  float ink = clamp((wide - abs(at.y)) * dots + 0.5, 0.0, 1.0) * clamp((size.x - abs(at.x)) * dots + 0.5, 0.0, 1.0);
  float side = at.y / wide, ridge = (told.z - 0.5) * 0.7;
  vec3 n = side > ridge ? vec3(-told.y, told.x, 0.9) : vec3(told.y, -told.x, 0.9);
  n = normalize(n + vec3(told.xy * (told.z - 0.35) * 0.5, 0.0));
  float lit = max(dot(n, normalize(vec3(-0.80, 0.60, 0.95))), 0.0);
  float shine = pow(max(dot(n, normalize(vec3(-0.52, 0.42, 1.25))), 0.0), 22.0) * (0.25 + 0.75 * step(0.55, fract(told.z * 7.3)));
  vec3 c = vec3(0.105, 0.105, 0.115) + vec3(0.20, 0.20, 0.215) * lit * lit + vec3(0.34, 0.345, 0.35) * shine;
  color = vec4(c * ink, ink);
}`;
  const BAR_V = PLACE + `uniform vec3 pose; out vec2 at;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0, way = vec2(cos(pose.z), sin(pose.z));
  at = c * vec2(${(LONG / 2 + 1.6).toFixed(3)}, ${(BROAD / 2 + 1.6).toFixed(3)});
  put(pose.xy + way * at.x + vec2(-way.y, way.x) * at.y);
}`;
  const BAR_F = `#version 300 es
precision highp float;
uniform vec3 pose; uniform float dots; in vec2 at; out vec4 color;
const vec2 HALF = vec2(${(LONG / 2).toFixed(3)}, ${(BROAD / 2).toFixed(3)});
float box(vec2 p, float round_) { vec2 q = abs(p) - HALF + round_; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_; }
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + 1.0), f.x), f.y); }
void main() {
  vec2 way = vec2(cos(pose.z), sin(pose.z));
  mat2 out_ = mat2(way, vec2(-way.y, way.x));      // from the bar to the card
  vec2 away = transpose(out_) * vec2(0.80, -0.60);
  // Its shade: tight where it touches the card, and wider away from the lamp.
  float shade = 0.0;
  for (int i = 0; i < 7; i++) { float k = (float(i) + 0.5) / 7.0; shade += smoothstep(0.05 + 0.42 * k, -0.05 - 0.42 * k, box(at - away * 0.62 * k, 0.10)); }
  shade = 0.52 * shade / 7.0 + 0.30 * smoothstep(0.16, -0.05, box(at, 0.10));
  float d = box(at, 0.10), ink = clamp(0.5 - d * dots, 0.0, 1.0);
  // The edge is eased over a tenth of a centimetre, so its slope turns the lamp's light as the bar is turned.
  vec2 e = vec2(0.004, 0.0);
  vec2 lean = vec2(box(at + e, 0.10) - box(at - e, 0.10), box(at + e.yx, 0.10) - box(at - e.yx, 0.10)) / 0.008;
  float down = smoothstep(-0.135, 0.0, d);
  vec2 wave = vec2(cloud(at * 7.0) - 0.5, cloud(at * 7.0 + 31.0) - 0.5) * 0.030 ;
  vec2 tilt = out_ * (lean * down * down * 1.5 + wave);
  vec3 n = normalize(vec3(tilt, 1.0));
  float lit = max(dot(n, normalize(vec3(-0.80, 0.60, 1.05))), 0.0);
  // A window's light on the enamel, broad and faint on top and bright along the edge that faces it.
  vec3 back = reflect(vec3(0.0, 0.0, -1.0), n);
  vec2 pane = (back.xy / max(back.z, 0.2) - vec2(-0.72, 0.56) + (out_ * at) * 0.16) * mat2(0.8, -0.6, 0.6, 0.8);
  float shine = smoothstep(0.62, 0.30, abs(pane.x)) * smoothstep(0.44, 0.22, abs(pane.y));
  float sheen = smoothstep(2.6, -2.0, dot(out_ * at, vec2(0.80, -0.60)));
  // Two coats that meet in the middle, a little unevenly, as a dipped bar's do.
  float meet = smoothstep(-0.012, 0.012, at.x + 0.010 * (cloud(vec2(at.y * 9.0, 3.0)) - 0.5));
  vec3 paint = mix(vec3(0.800, 0.118, 0.066), vec3(0.965, 0.950, 0.905), meet);
  paint *= 1.0 - 0.30 * smoothstep(0.022, 0.0, abs(at.x)) * 0.5;
  vec3 c = paint * (0.46 + 0.70 * lit) + vec3(0.90, 0.92, 0.95) * (0.55 * shine + 0.10 * sheen * sheen);
  c *= 1.0 - 0.38 * smoothstep(-0.035, 0.0, d) * (1.0 - lit);
  color = vec4(vec3(0.075, 0.085, 0.03) * shade, shade) * (1.0 - ink) + vec4(min(c, 1.0), 1.0) * ink;
}`;

  const chance = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const limit = (v, low, high) => Math.max(low, Math.min(high, v));

  function start(box) {
    const img = box.querySelector("img"), knob = box.querySelector("button");
    if (!img) return;
    let gl, canvas, look, scene, name = "", waking, failed = false, running = 0, last = 0, late = 0, quiet = 0, scale = 1, view, n = 0;
    /** The picture stays, and so there is nothing left for the button to do. */
    const fail = () => { failed = true; if (knob) knob.hidden = true; };
    let homeX, homeY, own, nudge, sway, loose, long, thick, X, Y, A, R, data, bufferA, bufferB;
    const bar = { x: 0, y: 0, turn: 0 }, hand = { x: 0, y: 0, turn: 0, slow: false };
    let grip = null;

    /** Scatter one scene's filings: more of them near the magnet, and none where the words go. */
    function scatter() {
      const draw = chance(5), { span: [w, h], at, count, clear } = scene;
      n = count;
      [homeX, homeY, own, nudge, sway, loose, long, thick, X, Y, A, R] = Array.from({ length: 12 }, () => new Float32Array(n));
      const normal = () => Math.sqrt(-2 * Math.log(1 - draw())) * Math.cos(6.2831853 * draw());
      for (let i = 0; i < n;) {
        const x = (draw() - 0.5) * (w + 0.4), y = (draw() - 0.5) * (h + 0.4), room = clear(x, y);
        const near = Math.exp(-(((x - at[0]) / 6.5) ** 2) - ((y - at[1]) / 5) ** 2);
        if (draw() > limit(room / 2.7 + 0.25, 0, 1) ** 1.6 * (0.55 + 0.45 * near)) continue;
        if (room < -0.55) continue;
        homeX[i] = x;
        homeY[i] = y;
        own[i] = draw();
        nudge[i] = limit(normal(), -2.4, 2.4);
        // Lines are never quite even: neighbours are put off by the same amount, which changes slowly over the card.
        sway[i] = 0.55 * (Math.sin(x * 1.9 + 1.3 * Math.sin(y * 1.1)) * Math.sin(y * 2.3 + 0.7 * Math.sin(x * 1.7))) + 0.13 * normal();
        loose[i] = draw() < 0.24 ? 0.25 : 0.93;
        long[i] = limit(Math.exp(Math.log(0.122) + 0.40 * normal()), 0.045, 0.30);
        thick[i] = long[i] * (0.040 + 0.050 * draw()) + 0.0040;
        i++;
      }
      data = new Float32Array(n * 4);
      const cast = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) cast.set([long[i], thick[i], own[i]], i * 3);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufferB);
      gl.bufferData(gl.ARRAY_BUFFER, cast, gl.STATIC_DRAW);
    }

    /**
     * Where every filing goes for the magnet as it lies, and one step toward it. Two poles make the field; a filing lies along
     * it and, because filings also pull on each other end to end, moves over to the nearest of the field's own lines.
     */
    function settle(h) {
      const c = Math.cos(bar.turn), s = Math.sin(bar.turn);
      let most = 0;
      for (let i = 0; i < n; i++) {
        const dx = homeX[i] - bar.x, dy = homeY[i] - bar.y;
        let u = dx * c + dy * s, v = dy * c - dx * s;
        const edgeU = LONG / 2 + 0.05 + 0.16 * own[i], edgeV = BROAD / 2 + 0.05 + 0.20 * own[i];
        if (Math.abs(u) < edgeU && Math.abs(v) < edgeV) { // pushed out from under it, by the shorter way
          if (edgeU - Math.abs(u) < edgeV - Math.abs(v)) u = Math.sign(u || 1) * edgeU; else v = Math.sign(v || 1) * edgeV;
        }
        const r1 = 1 / Math.sqrt((u + POLE) ** 2 + v * v + HIGH * HIGH), r2 = 1 / Math.sqrt((u - POLE) ** 2 + v * v + HIGH * HIGH);
        const k1 = r1 * r1 * r1, k2 = r2 * r2 * r2;
        const bu = (u + POLE) * k1 - (u - POLE) * k2, bv = v * (k1 - k2), b = Math.sqrt(bu * bu + bv * bv) + 1e-9;
        // The lines are where this is one of a set of even steps; the steps are halved as they spread, so they stay a hair apart.
        const line = (u + POLE) * r1 - (u - POLE) * r2, slope = Math.abs(v) * b + 1e-6;
        const step = 2 ** Math.round(Math.log2(0.19 * slope)), t = line / step + sway[i];
        const off = limit((Math.round(t) - t) * step / slope, -0.13, 0.13) * loose[i] * Math.min(1, b * 26);
        const side = v < 0 ? -1 : 1;
        u += off * side * bv / b;
        v -= off * side * bu / b;
        const x = bar.x + u * c - v * s, y = bar.y + u * s + v * c;
        const hold = Math.min(1, b / 0.034) ** 0.6; // a weak field leaves them nearly as they fell
        const a = Math.atan2(bv, bu) + bar.turn + nudge[i] * (0.075 + 0.62 * (1 - hold));
        const rise = Math.min(1, Math.max(0, (b - 0.42) / 1.7)) ** 0.8 * (0.2 + 0.85 * own[i]);
        if (!h) { X[i] = x; Y[i] = y; A[i] = a; R[i] = rise; continue; }
        const go = 1 - Math.exp(-h * (3.2 + 15 * Math.min(1, b * 9)) * (0.7 + 0.6 * own[i]));
        let turn = a - A[i];
        turn -= Math.PI * Math.round(turn / Math.PI); // iron has no head or tail, so it goes the shorter way round
        X[i] += (x - X[i]) * go;
        Y[i] += (y - Y[i]) * go;
        A[i] += turn * go;
        R[i] += (rise - R[i]) * go;
        const left = Math.abs(turn) * 0.05 + Math.abs(x - X[i]) + Math.abs(y - Y[i]);
        if (left > most) most = left;
      }
      return most;
    }

    async function build() {
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
      if (!gl) throw new Error("no WebGL 2");
      canvas.addEventListener("webglcontextlost", () => { fail(); rest(); canvas.remove(); });
      const part = (v, f) => {
        const p = gl.createProgram();
        for (const [kind, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(kind); gl.shaderSource(q, code); gl.compileShader(q); gl.attachShader(p, q); }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("the field's shader did not build");
        return { p, view: gl.getUniformLocation(p, "view"), dots: gl.getUniformLocation(p, "dots"), pose: gl.getUniformLocation(p, "pose") };
      };
      look = [part(SHADE_V, SHADE_F), part(IRON_V, IRON_F), part(BAR_V, BAR_F)];
      bufferA = gl.createBuffer();
      bufferB = gl.createBuffer();
      gl.bindVertexArray(gl.createVertexArray());
      for (const [at, size, buffer] of [[0, 4, bufferA], [1, 3, bufferB]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(at, 1); }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      img.after(canvas);
      fit();
    }
    const wake = () => (waking ??= build().catch(() => { fail(); canvas?.remove(); }));

    /** The scene of the picture the browser chose. */
    const chosen = () => [...box.querySelectorAll("[data-scene]")].find((e) => new URL((e.getAttribute("srcset") || e.getAttribute("src")).split(" ")[0], document.baseURI).href === img.currentSrc)?.dataset.scene ?? "wide";

    function measure() {
      const now = chosen();
      if (now !== name) { name = now; scene = SCENES[now] ?? SCENES.wide; home(); if (gl) { scatter(); settle(0); } }
      const { width, height } = box.getBoundingClientRect(), [w, h] = scene.span;
      const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
      scale = Math.max(width / w, height / h) || 1;
      view = [-w / 2 + (w - width / scale) * px, h / 2 - (h - height / scale) * py, scale / width, scale / height];
      return { width, height };
    }

    function fit() {
      if (!look) return;
      const { width, height } = measure(), dense = Math.min(devicePixelRatio || 1, 2);
      if (!width || !height) return;
      if (!X || X.length !== scene.count) { scatter(); settle(0); }
      canvas.width = Math.round(width * dense);
      canvas.height = Math.round(height * dense);
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const l of look) { gl.useProgram(l.p); gl.uniform4fv(l.view, view); gl.uniform1f(l.dots, scale * dense); }
    }

    function draw() {
      for (let i = 0, o = 0; i < n; i++) { data[o++] = X[i]; data[o++] = Y[i]; data[o++] = A[i]; data[o++] = R[i]; }
      gl.bindBuffer(gl.ARRAY_BUFFER, bufferA);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const l of look.slice(0, 2)) { gl.useProgram(l.p); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      gl.useProgram(look[2].p);
      gl.uniform3f(look[2].pose, bar.x, bar.y, bar.turn);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function home() {
      hand.x = bar.x = scene.at[0];
      hand.y = bar.y = scene.at[1];
      hand.turn = bar.turn = scene.turn * Math.PI / 180;
      grip = null;
    }
    function rest() {
      cancelAnimationFrame(running);
      running = 0;
      box.removeAttribute("data-live");
    }

    function frame(t) {
      late += (Math.min(0.5, (t - last) / 1000) - late) * 0.08;
      if (late > SLOW) { fail(); return back(); }
      const h = Math.min(0.05, Math.max(0.001, (t - last) / 1000)), go = hand.slow ? 1 - Math.exp(-h * 11) : 1;
      last = t;
      bar.x += (hand.x - bar.x) * go;
      bar.y += (hand.y - bar.y) * go;
      bar.turn += (hand.turn - bar.turn) * go;
      const most = settle(h) + Math.abs(hand.x - bar.x) + Math.abs(hand.y - bar.y);
      draw();
      box.setAttribute("data-live", "");
      box.setAttribute("data-known", "");
      quiet = most < 0.004 ? quiet + 1 : 0;
      running = quiet > 2 ? 0 : requestAnimationFrame(frame); // it stays where it was put, and the last frame with it
    }
    async function go() {
      if (failed || calm.matches) return;
      quiet = 0;
      if (running) return;
      await wake();
      if (failed || running || calm.matches) return;
      last = performance.now();
      late = 0;
      running = requestAnimationFrame(frame);
    }

    const keep = () => { const [a, b, c, d] = scene.reach; hand.x = limit(hand.x, a, b); hand.y = limit(hand.y, c, d); };
    const spot = (e) => { const r = box.getBoundingClientRect(); return [view[0] + (e.clientX - r.left) / scale, view[1] - (e.clientY - r.top) / scale]; };
    /** Whether a place is on the magnet, or near enough for a finger. */
    const over = ([x, y], slack) => { const c = Math.cos(bar.turn), s = Math.sin(bar.turn), dx = x - bar.x, dy = y - bar.y; return Math.abs(dx * c + dy * s) < LONG / 2 + slack && Math.abs(dy * c - dx * s) < BROAD / 2 + slack; };

    box.addEventListener("pointerdown", (e) => {
      if (e.button || calm.matches || failed || e.target.closest("a, button")) return;
      measure();
      const p = spot(e);
      if (!over(p, e.pointerType === "mouse" ? 0.12 : 0.55)) return;
      grip = { id: e.pointerId, x: p[0] - bar.x, y: p[1] - bar.y, was: p };
      hand.slow = false;
      box.setPointerCapture(e.pointerId);
      box.setAttribute("data-held", "");
      go();
    });
    // Only a finger on the magnet holds the page still; anywhere else it scrolls.
    box.addEventListener("touchstart", (e) => { if (e.touches.length === 1 && !calm.matches && !failed) { measure(); if (over(spot(e.touches[0]), 0.55)) e.preventDefault(); } }, { passive: false });
    box.addEventListener("pointermove", (e) => {
      if (grip?.id !== e.pointerId) {
        if (e.pointerType === "mouse" && !failed && !calm.matches) { measure(); box.toggleAttribute("data-near", over(spot(e), 0.12)); }
        return;
      }
      // Pushed off its middle, a bar on a card turns as it goes: the hand's place on it stays under the hand.
      const p = spot(e), mx = p[0] - grip.was[0], my = p[1] - grip.was[1];
      const turn = limit((grip.x * my - grip.y * mx) / (grip.x ** 2 + grip.y ** 2 + 1.5), -0.35, 0.35), c = Math.cos(turn), s = Math.sin(turn);
      [grip.x, grip.y] = [grip.x * c - grip.y * s, grip.x * s + grip.y * c];
      grip.was = p;
      hand.turn += turn;
      hand.x = p[0] - grip.x;
      hand.y = p[1] - grip.y;
      keep();
      go();
    });
    for (const k of ["pointerup", "pointercancel"]) box.addEventListener(k, (e) => { if (grip?.id === e.pointerId) { grip = null; box.removeAttribute("data-held"); } });

    // From the keyboard the arrows push it, and with Shift the left and right ones turn it. Choosing the button turns it too.
    if (knob) {
      const push = (x, y, turn) => { if (!scene) measure(); hand.slow = true; hand.x += x; hand.y += y; hand.turn += turn; keep(); go(); };
      knob.hidden = calm.matches;
      knob.addEventListener("click", () => push(0, 0, -Math.PI / 6));
      knob.addEventListener("keydown", (e) => {
        const way = { ArrowLeft: [-0.6, 0], ArrowRight: [0.6, 0], ArrowUp: [0, 0.6], ArrowDown: [0, -0.6] }[e.key];
        if (!way) return;
        e.preventDefault();
        if (e.shiftKey && way[0]) push(0, 0, -Math.sign(way[0]) * Math.PI / 12); else push(way[0], way[1], 0);
      });
    }

    const back = () => { if (scene) home(); if (X) settle(0); rest(); };
    new ResizeObserver(() => { if (look && !failed) { back(); fit(); } }).observe(box);
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && running) { cancelAnimationFrame(running); running = 0; for (const k of ["x", "y", "turn"]) bar[k] = hand[k]; settle(0); draw(); } }).observe(box);
    calm.addEventListener("change", () => { if (knob) knob.hidden = calm.matches; if (calm.matches) back(); });
    addEventListener("pagehide", (e) => { back(); if (!e.persisted) gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
    if (img.complete) measure(); else img.addEventListener("load", measure, { once: true });
  }

  for (const box of document.querySelectorAll(".field")) start(box);
})();
