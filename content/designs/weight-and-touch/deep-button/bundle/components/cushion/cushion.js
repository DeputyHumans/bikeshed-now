// SPDX-License-Identifier: Apache-2.0
// The padded wool gives under a hand and slowly comes back. It lights the page's own picture again, so at rest nothing is drawn over it.
//
// Markup: cushion.html. Each .cushion holds a <picture>, and `data-lie` on its <img> and on each <source> names the map that
// says how that picture's cloth lies. A button inside it, if there is one, works the hand from the keyboard. Without this
// script, or WebGL, or with less motion asked for, the picture stays as it is.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const SLOW = 0.07; // seconds to a frame: a device that takes longer keeps the picture
  const COLUMNS = 128; // the dent is worked out on a coarse net; the cloth's own detail is in the picture

  const VERTEX = "attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x, 1.0 - a.y) * 1.0; gl_Position = vec4(a * 2.0 - 1.0, 0.0, 1.0); }";
  const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D wool, lie, dent;
uniform vec4 crop;   // the part of the picture the box shows
uniform vec2 net;    // one step of the net
uniform float aspect;
float deep(vec2 p) { vec4 t = texture2D(dent, p); return (t.r * 255.0 * 256.0 + t.g * 255.0) / 65535.0 * 2.0 - 0.6; }
// The net is coarse, so it is read as one smooth surface: how it slopes across and down, and how deep it is.
vec3 even(vec2 p) {
  vec2 g = p / net - 0.5, f = fract(g), c = floor(g) + 0.5;
  vec4 x = vec4(f.x, f.x * f.x, f.x * f.x * f.x, 1.0), y = vec4(f.y, f.y * f.y, f.y * f.y * f.y, 1.0);
  vec4 wx = vec4(1.0 - 3.0 * x.x + 3.0 * x.y - x.z, 4.0 - 6.0 * x.y + 3.0 * x.z, 1.0 + 3.0 * x.x + 3.0 * x.y - 3.0 * x.z, x.z) / 6.0;
  vec4 wy = vec4(1.0 - 3.0 * y.x + 3.0 * y.y - y.z, 4.0 - 6.0 * y.y + 3.0 * y.z, 1.0 + 3.0 * y.x + 3.0 * y.y - 3.0 * y.z, y.z) / 6.0;
  vec4 dx = vec4(-1.0 + 2.0 * x.x - x.y, -4.0 * x.x + 3.0 * x.y, 1.0 + 2.0 * x.x - 3.0 * x.y, x.y) / 2.0;
  vec4 dy = vec4(-1.0 + 2.0 * y.x - y.y, -4.0 * y.x + 3.0 * y.y, 1.0 + 2.0 * y.x - 3.0 * y.y, y.y) / 2.0;
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    vec4 r = vec4(deep((c + vec2(-1.0, float(j) - 1.0)) * net), deep((c + vec2(0.0, float(j) - 1.0)) * net), deep((c + vec2(1.0, float(j) - 1.0)) * net), deep((c + vec2(2.0, float(j) - 1.0)) * net));
    float w = j == 0 ? wy.x : j == 1 ? wy.y : j == 2 ? wy.z : wy.w, e = j == 0 ? dy.x : j == 1 ? dy.y : j == 2 ? dy.z : dy.w;
    sum += vec3(dot(r, dx) * w, dot(r, wx) * e, dot(r, wx) * w);
  }
  return sum;
}
vec3 bright(vec3 c) { return pow(c, vec3(2.2)); }
float lamp(vec2 slope) {
  vec3 n = normalize(vec3(-slope.x, slope.y, 1.0));
  float key = max(dot(n, normalize(vec3(-4.2, 4.6, 4.0))), 0.0);
  float fill = max(dot(n, normalize(vec3(5.0, -1.0, 3.6))), 0.0);
  return 0.24 + 0.98 * key + 0.16 * fill + 0.08 * n.y;
}
void main() {
  vec3 e = even(v);
  float d = e.z;
  vec2 slope = e.xy * 5.4;
  // What lies in the dent is farther away, so it is drawn a little smaller, and the words on it go with it.
  vec2 from = v - vec2(slope.x, slope.y * aspect) * 0.030;
  vec2 at = crop.xy + from * crop.zw;
  vec3 c = bright(texture2D(wool, at).rgb);
  vec2 rest = (texture2D(lie, at).rg - 0.5) * 6.0;
  float before = lamp(rest), after = lamp(rest - slope * 1.9);
  float shade = exp(-0.42 * max(d, 0.0));
  c *= clamp(after / before, 0.25, 2.2) * shade;
  gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
}`;

  function start(box) {
    const img = box.querySelector("img");
    const knob = box.querySelector("button");
    let gl, canvas, program, buffers, where, lieFor = "", running = 0, last = 0, late = 0, still = 0, ready = false, failed = false;
    /** The picture stays, and so there is nothing left for the button to do. */
    const fail = () => { failed = true; if (knob) knob.hidden = true; };
    let columns = COLUMNS, rows = 64, now, pushed, bytes;
    const hand = { x: 0.5, y: 0.5, weight: 0, want: 0 };

    const texture = (unit, source) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, unit === 2 ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, unit === 2 ? gl.NEAREST : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
      if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      return t;
    };

    const map = (src) => new Promise((done, no) => {
      const i = new Image();
      i.onload = () => done(i);
      i.onerror = no;
      i.src = src;
    });

    /** The map named in the markup beside the picture the browser chose; each `srcset` holds one file. */
    const lieOf = (src) => [...box.querySelectorAll("[data-lie]")].find((e) => new URL(e.getAttribute("srcset") || e.getAttribute("src"), document.baseURI).href === src).dataset.lie;

    async function wake() {
      if (failed || calm.matches || !img.complete || !img.naturalWidth) return false;
      if (ready && lieFor === img.currentSrc) return true;
      const src = img.currentSrc;
      let lie;
      try { lie = await map(lieOf(src)); } catch { fail(); return false; }
      if (failed) return false;
      if (ready && lieFor === src) return true;
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
        if (!gl) { fail(); return false; }
        canvas.addEventListener("webglcontextlost", () => { fail(); rest(); canvas.remove(); });
        const make = (kind, code) => { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); return s; };
        program = gl.createProgram();
        gl.attachShader(program, make(gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(program, make(gl.FRAGMENT_SHADER, FRAGMENT));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { fail(); return false; }
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
        where = Object.fromEntries(["wool", "lie", "dent", "crop", "net", "aspect"].map((k) => [k, gl.getUniformLocation(program, k)]));
        img.closest("picture").after(canvas);
      }
      buffers?.forEach((t) => gl.deleteTexture(t));
      buffers = [texture(0, img), texture(1, lie), texture(2)];
      ["wool", "lie", "dent"].forEach((k, i) => gl.uniform1i(where[k], i));
      lieFor = src;
      ready = true;
      fit();
      return true;
    }

    function fit() {
      if (!ready) return;
      const { width, height } = box.getBoundingClientRect();
      const dense = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dense));
      canvas.height = Math.max(1, Math.round(height * dense));
      gl.viewport(0, 0, canvas.width, canvas.height);
      columns = COLUMNS;
      rows = Math.max(16, Math.min(256, Math.round(COLUMNS * height / width)));
      now = new Float32Array(columns * rows);
      pushed = new Float32Array(columns * rows);
      bytes = new Uint8Array(columns * rows * 3);
      // The same cut as `object-fit: cover` and the picture's own `object-position`.
      const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((k) => parseFloat(k) / 100);
      const k = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const w = width / (img.naturalWidth * k), h = height / (img.naturalHeight * k);
      gl.uniform4f(where.crop, (1 - w) * px, (1 - h) * py, w, h);
      gl.uniform2f(where.net, 1 / columns, 1 / rows);
      gl.uniform1f(where.aspect, columns / rows);
    }

    /** One step: the hand pushes the padding down, what it pushes goes sideways, and the wool comes back in its own time. */
    function step(h) {
      const size = 0.085 * columns * (matchMedia("(max-width: 40rem)").matches ? 1.9 : 1);
      hand.weight += (hand.want - hand.weight) * Math.min(1, h * 14);
      const cx = hand.x * columns - 0.5, cy = hand.y * rows - 0.5;
      let most = 0; // how far the wool still has to go, anywhere
      for (let j = 0, i = 0; j < rows; j++) {
        for (let k = 0; k < columns; k++, i++) {
          const q = ((k - cx) ** 2 + (j - cy) ** 2) / (size * size);
          const press = q < 20 ? hand.weight * (Math.exp(-q * 0.9) * 1.28 - Math.exp(-q * 0.36) * 0.28) : 0;
          // Down at once, back quickly at first and then slowly, as wadding does.
          const to = press;
          const d = now[i];
          const rate = Math.abs(to) > Math.abs(d) ? 16 : 1.1 + 2.6 * Math.abs(d);
          now[i] = d + (to - d) * Math.min(1, h * rate);
          most = Math.max(most, Math.abs(to - now[i]));
        }
      }
      return most;
    }

    function draw() {
      for (let i = 0, o = 0; i < now.length; i++) {
        const q = Math.max(0, Math.min(65535, Math.round((now[i] + 0.6) / 2 * 65535)));
        bytes[o++] = q >> 8;
        bytes[o++] = q & 255;
        bytes[o++] = 0;
      }
      gl.activeTexture(gl.TEXTURE2);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, columns, rows, 0, gl.RGB, gl.UNSIGNED_BYTE, bytes);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function rest() {
      cancelAnimationFrame(running);
      running = 0;
      box.removeAttribute("data-live");
    }

    function frame(t) {
      late += (Math.min(0.5, (t - last) / 1000) - late) * 0.08;
      if (late > SLOW) { fail(); return rest(); }
      const h = Math.min(0.034, (t - last) / 1000 || 0.016);
      last = t;
      const most = step(h);
      draw();
      box.setAttribute("data-live", "");
      box.setAttribute("data-known", "");
      still = most < 0.004 && Math.abs(hand.want - hand.weight) < 0.01 ? still + 1 : 0;
      if (still > 3) {
        if (hand.want) running = 0; // a hand is lying on it: the last frame stays
        else { now.fill(0); rest(); }
        return;
      }
      running = requestAnimationFrame(frame);
    }

    async function push(weight) {
      hand.want = weight;
      if (running || (!weight && !box.hasAttribute("data-live"))) return;
      if (!(await wake()) || running) return;
      last = performance.now();
      late = 0;
      still = 0;
      running = requestAnimationFrame(frame);
    }

    const place = (e) => {
      const r = box.getBoundingClientRect();
      hand.x = (e.clientX - r.left) / r.width;
      hand.y = (e.clientY - r.top) / r.height;
    };
    box.addEventListener("pointermove", (e) => {
      if (e.target.closest("a")) return push(0);
      place(e);
      if (e.pointerType === "mouse" || e.buttons) push(e.buttons ? 1 : 0.5);
    });
    box.addEventListener("pointerdown", (e) => { if (!e.target.closest("a")) { place(e); push(1); } });
    for (const k of ["pointerup", "pointercancel", "pointerleave"]) box.addEventListener(k, (e) => push(k === "pointerup" && e.pointerType === "mouse" ? 0.5 : 0));

    // From the keyboard: the arrows move the hand, and Space or Enter leans on it.
    let lift = 0;
    knob?.addEventListener("keydown", (e) => {
      const go = { ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (!go && e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (go) {
        hand.x = Math.max(0.04, Math.min(0.96, hand.x + go[0]));
        hand.y = Math.max(0.06, Math.min(0.94, hand.y + go[1]));
      }
      push(go ? 0.7 : 1);
      clearTimeout(lift);
      lift = setTimeout(() => push(0), 650);
    });
    knob?.addEventListener("blur", () => push(0));
    if (knob) knob.hidden = calm.matches;

    new ResizeObserver(() => { if (ready) { rest(); lieFor === img.currentSrc ? fit() : (ready = false); } }).observe(box);
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && ready) { hand.want = hand.weight = 0; now.fill(0); rest(); } }).observe(box);
    calm.addEventListener("change", () => { if (knob) knob.hidden = calm.matches; if (calm.matches) { hand.want = 0; rest(); } });
    addEventListener("pagehide", (e) => { rest(); if (!e.persisted) gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
  }

  for (const box of document.querySelectorAll(".cushion")) start(box);
})();
