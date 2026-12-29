// SPDX-License-Identifier: Apache-2.0
// Slide the key and every pin rides its cuts; let go and the joints come back to one line. Nothing is drawn while it rests.
//
// Markup: lock.html. Each .lock holds a picture of the lock at rest; `data-pin` and `data-key` on the <img> name the two
// parts this script builds the same lock from. A button inside it, if there is one, works the key from the keyboard.
// Without this script, or WebGL 2, or with less motion asked for, the picture stays as it is.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const SLOW = 0.07; // seconds to a frame: a device that takes longer keeps the picture

  // The lock, in lengths from pin to pin. tools/render-shear-line.py cuts its parts to the same figures.
  const CUTS = [3, 1, 4, 2, 5, 3, 0, 2, 4], PITCH = 3, DEPTH = 0.34, LINE = 2, DRIVER = 1.5, RANKS = 5;
  const COS = Math.cos(24 * Math.PI / 180), BACK = 0.866 * Math.sin(24 * Math.PI / 180);
  const WIDE = 80 / 3, TALL = 854 / 90, FOOT = -3.1; // what the picture shows, and where its lower edge is

  /** How high the key's edge stands at `x`. */
  const edge = (x) => {
    const i = Math.floor(x / PITCH), n = CUTS.length, a = CUTS[((i % n) + n) % n], b = CUTS[(((i + 1) % n) + n) % n];
    return -DEPTH * (a + (b - a) * Math.max(0, Math.min(1, (x / PITCH - i - 0.22) / 0.56)));
  };

  const PLACE = `#version 300 es
precision highp float;
uniform vec4 view;  // left, top, and how much of each a unit takes
void put(vec2 p) { gl_Position = vec4((p.x - view.x) * view.z * 2.0 - 1.0, 1.0 - (view.y - p.y) * view.w * 2.0, 0.0, 1.0); }
`;
  const KEY_V = PLACE + `out vec2 at;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); at = vec2(mix(-14.0, 14.0, c.x), mix(-3.8, 2.1, c.y)); put(at); }`;
  const KEY_F = `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform sampler2D bar;
uniform float slid;
uniform float cuts[9];
float edge(float x) {
  float i = floor(x / 3.0);
  int n = int(mod(i, 9.0));
  float a = cuts[n], b = cuts[(n + 1) % 9];
  return -0.34 * mix(a, b, clamp((x / 3.0 - i - 0.22) / 0.56, 0.0, 1.0));
}
void main() {
  float x = at.x - slid;
  vec4 t = texture(bar, vec2(x / 27.0, (197.87 - at.y * 96.0) / 554.0));
  // How far back from the front of the cut edge this is: the pins stand over the rest and keep the light off it.
  float in_ = (at.y - (edge(x) * ${COS.toFixed(5)} - 0.25217)) / 0.40674;
  float under = smoothstep(-0.02, 0.02, in_);
  vec3 shade = mix(vec3(1.0, 0.94, 0.84), vec3(0.34, 0.25, 0.14), smoothstep(0.0, 0.85, in_));
  // The face is brushed: the light on it stays where the lamps are while the metal goes by.
  float lean = at.x + 0.30 * at.y;
  float glow = 0.86 + 0.42 * exp(-pow((lean + 5.2) / 3.4, 2.0)) + 0.26 * exp(-pow((lean - 8.4) / 1.5, 2.0));
  float lip = smoothstep(-0.060, -0.030, in_ * 0.40674) * (1.0 - under);
  vec3 face = min(t.rgb * glow * vec3(1.02, 1.0, 0.965), vec3(1.0)) + lip * 0.30 * t.a;
  // The channel milled along it: a dark lip above, and the light it catches just over that.
  face *= 1.0 - 0.42 * smoothstep(0.055, 0.0, abs(at.y + 2.115));
  face += 0.16 * smoothstep(0.035, 0.0, abs(at.y + 2.050)) * t.a;
  color = vec4(mix(face, t.rgb * shade, under), t.a);
}`;
  const PIN_V = PLACE + `layout(location = 0) in vec4 pin;  // where across, which rank, how high its foot was cut, how far it is lifted
layout(location = 1) in float before; // how far the two in front of it are lifted
out vec2 at;
out vec3 told;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float k = ${COS.toFixed(5)}, back = pin.y * ${BACK.toFixed(5)};
  float tall = 150.75 + (${LINE.toFixed(1)} - pin.z) * k * 96.0 + 8.76;
  at = vec2(c.x, tall * (1.0 - c.y));
  told = vec3(tall, pin.y, pin.w - before);
  put(vec2(pin.x + c.x - 0.5, (${LINE.toFixed(1)} + pin.w) * k + back + (150.75 - at.y) / 96.0));
}`;
  const PIN_F = `#version 300 es
precision highp float;
in vec2 at;
in vec3 told;
out vec4 color;
uniform sampler2D pin;
void main() {
  // The top and the joint are measured from the top, the cone from the foot, and the plain brass between them gives.
  float low = 484.0 - (told.x - at.y);
  vec4 t = mix(texture(pin, vec2(at.x, at.y / 484.0)), texture(pin, vec2(at.x, low / 484.0)), smoothstep(312.0, 440.0, low));
  if (told.y > 0.5) {
    // A pin behind is lit only as far down as the light gets between the two in front.
    float deep = ${DRIVER.toFixed(1)} - told.z - (150.75 - at.y) / 96.0 / ${COS.toFixed(5)};
    float open = 0.16 + 0.84 * exp(-2.4 * max(deep - 0.05, 0.0));
    t.rgb *= open * mix(vec3(1.0, 0.90, 0.72), vec3(1.0), open);
  }
  color = t;
}`;

  function start(box) {
    const img = box.querySelector("img[data-pin]"), knob = box.querySelector("button");
    if (!img) return;
    let gl, canvas, look, pins, data, buffer, waking, failed = false, running = 0, last = 0, late = 0, quiet = 0, shift = 0, speed = 0, goal = 0, held = false, timer = 0, scale = 1;
    /** The picture stays, and so there is nothing left for the button to do. */
    const fail = () => { failed = true; if (knob) knob.hidden = true; };

    const picture = (src) => new Promise((done, no) => { const i = new Image(); i.onload = () => done(i); i.onerror = no; i.src = src; });

    function program(v, f) {
      const p = gl.createProgram();
      for (const [kind, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("the lock's shader did not build");
      return p;
    }

    async function build() {
      const [pin, key] = await Promise.all([picture(img.dataset.pin), picture(img.dataset.key)]);
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
      if (!gl) throw new Error("no WebGL 2");
      canvas.addEventListener("webglcontextlost", () => { fail(); rest(); canvas.remove(); });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      [pin, key].forEach((source, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, unit ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      });
      const part = (v, f, names) => { const p = program(v, f); return Object.fromEntries([["p", p], ...names.map((n) => [n, gl.getUniformLocation(p, n)])]); };
      look = { key: part(KEY_V, KEY_F, ["view", "bar", "slid", "cuts"]), pin: part(PIN_V, PIN_F, ["view", "pin"]) };
      gl.useProgram(look.key.p);
      gl.uniform1i(look.key.bar, 1);
      gl.uniform1fv(look.key.cuts, CUTS);
      gl.useProgram(look.pin.p);
      gl.uniform1i(look.pin.pin, 0);
      // The rank at the back is drawn first, so each one stands in front of the last.
      pins = [];
      for (let j = RANKS - 1; j >= 0; j--) for (let i = -15; i <= 14; i++) { const x = i + 0.5 * (j % 2); pins.push({ x, j, cut: edge(x), up: 0, fall: 0 }); }
      const of = new Map(pins.map((p) => [`${p.j}:${p.x}`, p]));
      for (const p of pins) p.front = [of.get(`${p.j - 1}:${p.x - 0.5}`), of.get(`${p.j - 1}:${p.x + 0.5}`)].filter(Boolean);
      data = new Float32Array(pins.length * 5);
      buffer = gl.createBuffer();
      gl.bindVertexArray(gl.createVertexArray());
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (const [at, size, from] of [[0, 4, 0], [1, 1, 16]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, from); gl.vertexAttribDivisor(at, 1); }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      img.after(canvas);
      fit();
    }

    const wake = () => (waking ??= build().catch(() => { fail(); canvas?.remove(); }));

    function fit() {
      if (!look) return;
      const { width, height } = box.getBoundingClientRect(), dense = Math.min(devicePixelRatio || 1, 2);
      if (!width || !height) return;
      canvas.width = Math.round(width * dense);
      canvas.height = Math.round(height * dense);
      gl.viewport(0, 0, canvas.width, canvas.height);
      // The same part of the lock that `object-fit: cover` shows of the picture.
      const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
      scale = Math.max(width / WIDE, height / TALL);
      const view = [-WIDE / 2 + (WIDE - width / scale) * px, FOOT + TALL - (TALL - height / scale) * py, scale / width, scale / height];
      for (const k of ["key", "pin"]) { gl.useProgram(look[k].p); gl.uniform4fv(look[k].view, view); }
    }

    function draw() {
      let o = 0;
      for (const p of pins) {
        data.set([p.x, p.j, p.cut, p.up, p.front.length ? p.front.reduce((a, q) => a + q.up, 0) / p.front.length : 0], o);
        o += 5;
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(look.key.p);
      gl.uniform1f(look.key.slid, shift);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(look.pin.p);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pins.length);
    }

    /** One step: the key goes toward the hand; the cuts lift a pin at once, and its spring sends it down after them. */
    function step(h) {
      const pull = held ? 900 : 90; // a hand holds the key; a hand that has let go leaves it to run home
      speed += ((goal - shift) * pull - speed * 2 * Math.sqrt(pull)) * h;
      shift += speed * h;
      let most = Math.abs(shift - goal) + Math.abs(speed) * 0.05;
      for (const p of pins) {
        const floor = edge(p.x - shift) - p.cut;
        p.fall -= 90 * h;
        p.up += p.fall * h;
        if (p.up <= floor) { p.fall = p.fall < -2.4 ? p.fall * -0.22 : 0; p.up = floor; }
        most = Math.max(most, p.up - floor);
      }
      return most;
    }

    function rest() {
      cancelAnimationFrame(running);
      running = 0;
      box.removeAttribute("data-live");
    }

    function home() {
      goal = shift = speed = 0;
      held = false;
      for (const p of pins ?? []) p.up = p.fall = 0;
    }

    function frame(t) {
      late += (Math.min(0.5, (t - last) / 1000) - late) * 0.08;
      if (late > SLOW) { fail(); home(); return rest(); }
      const h = Math.min(0.034, Math.max(0.001, (t - last) / 1000));
      last = t;
      let most = 0;
      for (let i = 0; i < 4; i++) most = step(h / 4);
      draw();
      box.setAttribute("data-live", "");
      box.setAttribute("data-known", "");
      quiet = most < 0.004 ? quiet + 1 : 0;
      if (quiet > 3) {
        if (goal === 0 && !held) { home(); rest(); } else running = 0; // held away from home: the last frame stays
        return;
      }
      running = requestAnimationFrame(frame);
    }

    async function move(to, firm = false) {
      if (failed || calm.matches) return;
      goal = to;
      held = firm;
      quiet = 0;
      if (running) return;
      await wake();
      if (failed || running || calm.matches) return;
      last = performance.now();
      late = 0;
      running = requestAnimationFrame(frame);
    }

    // A hand on the key. A finger may still scroll the page up and down: see `touch-action` in lock.css.
    let from = null;
    box.addEventListener("pointerdown", (e) => {
      if (e.button || e.target.closest("a, button")) return;
      from = { x: e.clientX, shift, id: e.pointerId };
      box.setPointerCapture(e.pointerId);
      clearTimeout(timer);
      box.setAttribute("data-held", "");
      move(shift, true);
    });
    box.addEventListener("pointermove", (e) => {
      if (from?.id === e.pointerId) return void move(from.shift + (e.clientX - from.x) / scale, true);
      if (from || e.pointerType !== "mouse" || e.target.closest("a, button")) return;
      // A mouse going by moves it a little, so it is plain that the key slides.
      const r = box.getBoundingClientRect();
      move(((e.clientX - r.left) / r.width - 0.5) * 1.3);
    });
    const loose = () => { from = null; box.removeAttribute("data-held"); move(0); };
    for (const k of ["pointerup", "pointercancel"]) box.addEventListener(k, (e) => { if (from?.id === e.pointerId) loose(); });
    box.addEventListener("pointerleave", (e) => { if (!from && e.pointerType === "mouse") move(0); });

    // From the keyboard, or by choosing the button: one cut at a time, and home after a moment.
    const cut = (way) => { move(Math.round(goal / PITCH) * PITCH + way * PITCH); clearTimeout(timer); timer = setTimeout(() => move(0), 1500); };
    if (knob) {
      knob.hidden = calm.matches;
      knob.addEventListener("click", () => cut(1));
      knob.addEventListener("keydown", (e) => {
        const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (way) { e.preventDefault(); cut(way); }
        if (e.key === "Escape") { clearTimeout(timer); move(0); }
      });
    }

    new ResizeObserver(() => { if (look && !failed) { clearTimeout(timer); home(); rest(); fit(); } }).observe(box);
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && look) { clearTimeout(timer); home(); rest(); } }).observe(box);
    calm.addEventListener("change", () => { if (knob) knob.hidden = calm.matches; if (calm.matches) { clearTimeout(timer); home(); rest(); } });
    addEventListener("pagehide", (e) => { home(); rest(); if (!e.persisted) gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
  }

  for (const box of document.querySelectorAll(".lock")) start(box);
})();
