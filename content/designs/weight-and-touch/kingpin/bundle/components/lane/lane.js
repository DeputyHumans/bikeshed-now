// SPDX-License-Identifier: Apache-2.0
// Roll the ball and ten pins fall by their own weight, then ten are set down again. Nothing moves until it is rolled.
//
// Markup: lane.html. Each .lane holds the floor, and a picture of the pins standing on it, which this script draws again and
// knocks down. A button inside it, if there is one, rolls the ball from the keyboard. Without this script, or WebGL 2, or
// with less motion asked for, the pictures stay as they are.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const SLOW = 0.07; // seconds to a frame: a device that takes longer keeps the picture

  // Lengths are in metres, weights in kilograms, and a pin and a ball are the size the rules of the game give them.
  const IN = 0.0254, G = 9.81, MIDDLE = 5.8 * IN, PIN = 1.5876, BALL = 6.8, R = 4.25 * IN, SPOT = 12 * IN;
  const LINE = [[0, 1.0155], [0.75, 1.414], [2.25, 1.9545], [3.375, 2.255], [4.5, 2.383], [5.875, 2.2815], [7.25, 1.8515], [8.625, 1.2355], [9.375, 0.98], [10, 0.8985], [10.875, 0.9415], [11.75, 1.0465], [12.625, 1.2065], [13.5, 1.2735], [14.2, 1.13], [14.72, 0.76], [15, 0]];
  const ROUND = [[1.4, 1.15], [3, 2.12], [4.5, 2.383], [6, 2.2], [7.4, 1.75], [9, 1.1], [10.6, 0.92], [12, 1.1], [13.5, 1.27]].map(([h, r]) => [h * IN - MIDDLE, r * IN]);
  const RINGS = LINE.slice(0, -1).map(([h, r]) => [h * IN - MIDDLE, r * IN]);
  const PIT = -1.26; // the floor ends here, and what goes past falls out of sight
  // The eye, and what the pictures show: left, foot, width and height at one metre from it. tools/render-kingpin.py has the same.
  const EYE = [0, 0.30, 1.2], SEEN = [-0.916, -0.335, 1.2, 0.57375];
  const PACE = 0.62; // the fall is shown a little slower than it happens, so it can be followed

  // ---- ten pins and a ball ----

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const stem = (q) => [2 * (q[0] * q[1] - q[3] * q[2]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]), 2 * (q[1] * q[2] + q[3] * q[0])];
  const spots = () => [0, 1, 2, 3].flatMap((row) => Array.from({ length: row + 1 }, (_, i) => [(i - row / 2) * SPOT, MIDDLE, -row * SPOT * Math.sqrt(3) / 2]));
  const rack = () => spots().map((p) => ({ pin: true, p, q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], im: 1 / PIN, ia: 1 / (PIN * 0.0018), it: 1 / (PIN * 0.0125), calm: 0, asleep: true }));
  const ball = (x, speed, aim, spin) => ({ pin: false, p: [x, R, 1.15], q: [0, 0, 0, 1], v: [aim * speed, 0, -speed], w: [-speed / R, 0, spin], im: 1 / BALL, ia: 1 / (0.4 * BALL * R * R), it: 1 / (0.4 * BALL * R * R), calm: 0, asleep: false });

  /** Inverse inertia times `x`: a pin turns easily about its own stem and less easily across it. */
  const turn = (b, x) => { const k = dot(b.u, x) * (b.ia - b.it); return [x[0] * b.it + b.u[0] * k, x[1] * b.it + b.u[1] * k, x[2] * b.it + b.u[2] * k]; };
  const push = (b, r, j, s) => { const t = turn(b, cross(r, j)); for (let i = 0; i < 3; i++) { b.v[i] += s * j[i] * b.im; b.w[i] += s * t[i]; } };
  const going = (b, r) => { const c = cross(b.w, r); return [b.v[0] + c[0], b.v[1] + c[1], b.v[2] + c[2]]; };
  const heft = (b, r, n) => { const c = cross(r, n); return b.im + dot(c, turn(b, c)); };

  /** One step of the fall: find every touch, then settle them all together. Answers whether anything still moves. */
  function fall(bodies, h, drag) {
    const touches = [], old = bodies.old ?? new Map();
    // `n` points from `b` to `a`, and is up where `b` is the floor.
    const touch = (key, a, b, ra, rb, n, deep, grip, bounce) => {
      const o = old.get(key) ?? [0, 0, 0];
      const t1 = Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0]), l = Math.hypot(...t1);
      for (let i = 0; i < 3; i++) t1[i] /= l;
      const t2 = cross(n, t1), va = going(a, ra), vb = b ? going(b, rb) : [0, 0, 0], vn = dot(n, [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]]);
      const m = (d) => 1 / (heft(a, ra, d) + (b ? heft(b, rb, d) : 0));
      const c = { key, a, b, ra, rb, n, t1, t2, mn: m(n), m1: m(t1), m2: m(t2), jn: o[0], j1: o[1], j2: o[2], grip, aim: Math.max(vn < -0.25 ? -bounce * vn : 0, Math.min(1.2, 0.18 * Math.max(0, deep - 0.0006) / h)) + (deep < 0 ? deep / h : 0) };
      const j = [0, 1, 2].map((k) => n[k] * c.jn + t1[k] * c.j1 + t2[k] * c.j2);
      push(a, ra, j, 1);
      if (b) push(b, rb, j, -1);
      touches.push(c);
    };
    const UP = [0, 1, 0];
    for (const b of bodies) { b.u = stem(b.q); if (!b.asleep) b.v[1] -= G * h; }
    bodies.forEach((b, i) => {
      if (b.asleep || b.p[1] < -0.05 || b.p[2] < PIT) return;
      if (!b.pin) { const d = R - b.p[1]; if (d > -0.002) touch(`f${i}`, b, null, [0, -R, 0], null, UP, d, 0.12, 0); return; }
      const u = b.u, down = [u[0] * u[1], u[1] * u[1] - 1, u[2] * u[1]], l = Math.hypot(...down);
      if (Math.abs(u[1]) > 0.9) { // it stands: its foot touches all the way round
        const e1 = cross(u, [1, 0, 0]), m = Math.hypot(...e1), e2 = cross(u, e1.map((x) => x / m)), ring = u[1] > 0 ? RINGS[0] : RINGS[RINGS.length - 1];
        for (let k = 0; k < 12; k++) {
          const c = Math.cos(k * Math.PI / 6) * ring[1] / m, s = Math.sin(k * Math.PI / 6) * ring[1], r = [0, 1, 2].map((x) => u[x] * ring[0] + e1[x] * c + e2[x] * s), d = -(b.p[1] + r[1]);
          if (d > -0.002) touch(`g${i}.${k}`, b, null, r, null, UP, d, 0.35, 0.15);
        }
        return;
      }
      RINGS.forEach(([z, rad], k) => { // it leans or lies: each ring of its outline touches at its lowest place
        const r = [0, 1, 2].map((x) => u[x] * z + down[x] / l * rad), d = -(b.p[1] + r[1]);
        if (d > -0.002) touch(`r${i}.${k}`, b, null, r, null, UP, d, 0.3, 0.3);
      });
    });
    for (let i = 0; i < bodies.length; i++) for (let k = i + 1; k < bodies.length; k++) {
      const a = bodies[i], b = bodies[k];
      if (a.asleep && b.asleep) continue;
      const far = (a.pin ? 0.25 : R) + (b.pin ? 0.25 : R);
      if ((a.p[0] - b.p[0]) ** 2 + (a.p[1] - b.p[1]) ** 2 + (a.p[2] - b.p[2]) ** 2 > far * far) continue;
      const sa = a.pin ? ROUND : [[0, R]], sb = b.pin ? ROUND : [[0, R]], met = [];
      sa.forEach(([ha, ra], m) => sb.forEach(([hb, rb], n) => {
        const pb = [0, 1, 2].map((x) => b.p[x] + b.u[x] * hb), d = [0, 1, 2].map((x) => a.p[x] + a.u[x] * ha - pb[x]), l = Math.hypot(...d), deep = ra + rb - l;
        if (deep > 0 && l > 1e-6) met.push([deep, `${i}.${m}-${k}.${n}`, d.map((x) => x / l), pb, rb]);
      }));
      met.sort((x, y) => y[0] - x[0]);
      for (const [deep, key, way, pb, rb] of met.slice(0, 3)) {
        for (const o of [a, b]) if (o.asleep) { o.asleep = false; o.calm = 0; }
        const c = [0, 1, 2].map((x) => pb[x] + way[x] * (rb - deep / 2));
        touch(key, a, b, c.map((v, x) => v - a.p[x]), c.map((v, x) => v - b.p[x]), way, deep, 0.12, a.pin && b.pin ? 0.65 : 0.7);
      }
    }
    for (let round = 0; round < 14; round++) for (const c of touches) {
      const { a, b, ra, rb, n, t1, t2 } = c;
      const rel = () => { const x = going(a, ra), y = b ? going(b, rb) : [0, 0, 0]; return [x[0] - y[0], x[1] - y[1], x[2] - y[2]]; };
      const go = (d, j) => { const v = [d[0] * j, d[1] * j, d[2] * j]; push(a, ra, v, 1); if (b) push(b, rb, v, -1); };
      const j = Math.max(0, c.jn + (c.aim - dot(rel(), n)) * c.mn);
      go(n, j - c.jn);
      c.jn = j;
      const v = rel(), most = c.grip * j;
      let x1 = c.j1 - dot(v, t1) * c.m1, x2 = c.j2 - dot(v, t2) * c.m2;
      const s = Math.hypot(x1, x2);
      if (s > most && s > 0) { x1 *= most / s; x2 *= most / s; }
      go(t1, x1 - c.j1);
      go(t2, x2 - c.j2);
      c.j1 = x1;
      c.j2 = x2;
    }
    bodies.old = new Map(touches.map((c) => [c.key, [c.jn, c.j1, c.j2]]));
    let moving = false;
    for (const b of bodies) {
      if (b.asleep) continue;
      const [x, y, z, w] = b.q, [a, e, c] = b.w, k = h / 2, low = b.p[1] < 0.12, d = Math.exp(-h * (b.pin ? 0.9 + (low ? drag : 0) : 0.05));
      for (let i = 0; i < 3; i++) { b.p[i] += b.v[i] * h; b.w[i] *= d; if (b.pin && low && i !== 1) b.v[i] *= Math.exp(-h * drag); }
      const q = [x + k * (a * w + e * z - c * y), y + k * (e * w + c * x - a * z), z + k * (c * w + a * y - e * x), w - k * (a * x + e * y + c * z)], l = Math.hypot(...q);
      b.q = q.map((v) => v / l);
      b.calm = dot(b.v, b.v) + 0.01 * dot(b.w, b.w) < 0.0025 ? b.calm + h : 0;
      if (b.calm > 0.3 || b.p[1] < -1 || b.p[2] < -3) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; } else moving = true;
    }
    return moving;
  }

  // ---- how they look ----

  const HEAD = `#version 300 es
precision highp float;
`;
  /** What every surface knows of the hall: two long lamps overhead, the wall, the floor, and the other bodies in the way. */
  const HALL = `
uniform mat4 bodies[11];  // stem and place of each, and how much of it is there; the last is the ball
uniform vec3 wall, maple;
const vec3 KEY = vec3(-0.53, 0.74, 0.42);
float box(vec3 o, vec3 d, vec3 m, vec2 half_, float soft) { // a lamp lying flat at height m.y
  if (d.y < 0.02) return 0.0;
  vec2 p = (o + d * ((m.y - o.y) / d.y)).xz - m.xz;
  vec2 q = smoothstep(half_ + soft, half_ - soft, abs(p));
  return q.x * q.y;
}
vec3 hall(vec3 o, vec3 d) {
  float up = d.y;
  vec3 far_ = mix(vec3(0.085, 0.10, 0.095), wall, smoothstep(0.35, -0.45, d.z));  // the bright wall behind the pins, and the dim hall in front
  far_ *= mix(1.0, 0.55, smoothstep(0.15, 0.9, up));
  vec3 c = far_;
  c += vec3(9.5, 9.2, 8.7) * box(o, d, vec3(-1.35, 2.1, 0.9), vec2(0.42, 1.7), 0.05);
  c += vec3(5.0, 5.2, 5.4) * box(o, d, vec3(1.55, 2.1, 0.4), vec2(0.16, 1.6), 0.04);
  return c;
}
/** How much of the light from the way n is kept off by round things nearby, and how much of the lamp's own. */
vec2 kept(vec3 p, vec3 n, int own) {
  float near_ = 1.0, lit = 1.0;
  for (int i = 0; i < 11; i++) {
    if (i == own || bodies[i][3].x <= 0.0) continue;
    vec3 at = bodies[i][1].xyz, u = bodies[i][0].xyz;
    if (dot(p - at, p - at) > 1.2) continue;
    float there = bodies[i][3].x;
    for (int k = 0; k < 4; k++) {
      vec2 s = i == 10 ? vec2(0.0, k == 0 ? 0.108 : 0.0) : k == 0 ? vec2(-0.090, 0.040) : k == 1 ? vec2(-0.030, 0.058) : k == 2 ? vec2(0.055, 0.036) : vec2(0.175, 0.030);
      if (s.y == 0.0) break;
      vec3 d = at + u * s.x - p;
      float l = length(d), r = s.y;
      float face = dot(n, d) / l;
      near_ *= 1.0 - there * clamp(face * 0.5 + 0.5, 0.0, 1.0) * clamp(face + r / l, 0.0, 1.0) * min(r * r / (l * l), 0.9);
      float along = dot(KEY, d);
      if (along > 0.0) {
        float off = length(d - KEY * along), wide = 0.20 * along + 0.002;
        lit *= 1.0 - there * smoothstep(r + wide, r - wide, off) * min(1.0, r * r / (wide * wide * 0.36));
      }
    }
  }
  return vec2(near_, lit);
}
vec3 film(vec3 c) { return mix(c, 0.72 + 0.28 * (1.0 - exp(-(max(c, 0.72) - 0.72) / 0.28)), step(0.72, c)); }
vec3 shown(vec3 c) { c = clamp(film(c), 0.0, 1.0); return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;
  const BODY_V = HEAD + `
layout(location = 0) in vec4 shape;    // how far out and up a ring is, and which way it faces
layout(location = 1) in float around;
layout(location = 2) in vec3 place;
layout(location = 3) in vec4 q;
layout(location = 4) in vec2 told;     // which body, and how much of it is there
uniform vec4 view;
uniform float mirror;
out vec3 at, face, own;
flat out int who;
out float there;
vec3 spun(vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec2 c = vec2(cos(around), sin(around));
  own = vec3(shape.x * c.x, shape.y, shape.x * c.y);
  at = spun(own) + place;
  face = spun(vec3(shape.z * c.x, shape.w, shape.z * c.y));
  who = int(told.x);
  there = told.y;
  float deep = ${EYE[2].toFixed(2)} - at.z;
  vec2 s = vec2(at.x - ${EYE[0].toFixed(2)}, at.y * mirror - ${EYE[1].toFixed(2)});
  gl_Position = vec4((s.x - view.x * deep) * view.z * 2.0 - deep, (s.y - view.y * deep) * view.w * 2.0 - deep, deep * 0.9 - 0.1, deep);
}`;
  const BODY_F = HEAD + HALL + `
in vec3 at, face, own;
flat in int who;
in float there;
uniform float mirror;
out vec4 color;
void main() {
  if (at.y < -0.001 && at.z > ${PIT.toFixed(2)}) discard;
  vec3 n = normalize(face), eye = vec3(${EYE[0].toFixed(2)}, ${EYE[1].toFixed(2)} * mirror, ${EYE[2].toFixed(2)});
  vec3 o = normalize(eye - at);
  vec3 matt;
  float shine = 0.045;
  if (who == 10) {
    // The ball: deep resin, clouded, with three holes.
    vec3 s = normalize(own);
    float cloud = sin(s.x * 5.0 + 2.6 * sin(s.y * 4.0 + s.z * 3.0)) * sin(s.z * 6.0 + 2.0 * sin(s.x * 3.0 - s.y * 5.0));
    matt = mix(vec3(0.115, 0.012, 0.030), vec3(0.42, 0.035, 0.075), smoothstep(-0.5, 0.9, cloud));
    float hole = 0.0;
    for (int k = 0; k < 3; k++) { vec3 h = normalize(k == 0 ? vec3(0.16, 0.95, 0.10) : k == 1 ? vec3(-0.16, 0.95, 0.10) : vec3(0.0, 0.88, -0.50)); hole = max(hole, smoothstep(0.9905, 0.9925, dot(s, h))); }
    matt *= 1.0 - hole;
    shine *= 1.0 - hole;
  } else {
    float h = (own.y + ${MIDDLE.toFixed(5)}) / ${IN};
    matt = vec3(0.86, 0.845, 0.80);
    float w = fwidth(h) * 0.7 + 0.004;
    float band = max(smoothstep(10.02 - w, 10.02 + w, h) * smoothstep(10.52 + w, 10.52 - w, h), smoothstep(11.02 - w, 11.02 + w, h) * smoothstep(11.52 + w, 11.52 - w, h));
    matt = mix(matt, vec3(0.60, 0.017, 0.040), band);
    matt = mix(vec3(0.30, 0.29, 0.27), matt, smoothstep(0.02, 0.05, h));                     // the nylon foot
    matt *= mix(vec3(0.80, 0.78, 0.72), vec3(1.0), smoothstep(0.62 - w, 0.62 + w, h));
  }
  vec2 k = kept(at, n, who);
  float low = clamp(at.y / 0.10, 0.0, 1.0);
  vec3 light = vec3(2.75, 2.64, 2.44) * pow(clamp(dot(n, KEY) * 0.74 + 0.26, 0.0, 1.0), 1.55) * k.y;
  light += vec3(0.50, 0.53, 0.55) * clamp(dot(n, normalize(vec3(0.75, 0.6, 0.25))) * 0.8 + 0.2, 0.0, 1.0) * k.x;
  light += wall * 0.42 * clamp(-n.z * 0.6 + 0.5, 0.0, 1.0) * k.x;
  light += maple * 0.80 * clamp(0.5 - n.y * 0.5, 0.0, 1.0) * mix(0.45, 1.0, low) * k.x;       // the floor lights them from below
  light += vec3(0.10) * k.x;
  // What the glaze shows: the lamps, the wall, the floor, and the pins beside it.
  vec3 r = reflect(-o, n), seen;
  if (r.y < -0.01 && at.y > 0.0) { vec3 f = at - r * (at.y / r.y); seen = maple * 0.72 * mix(0.35, 1.0, clamp(length(f.xz - at.xz) / 0.09, 0.0, 1.0)); } else seen = hall(at, r);
  for (int i = 0; i < 10; i++) {
    if (i == who || bodies[i][3].x <= 0.0) continue;
    vec3 a = bodies[i][1].xyz - at, u = bodies[i][0].xyz;
    float al = dot(a, r);
    if (al < 0.0) continue;
    vec3 m = r * al - a;
    float hh = clamp(dot(m, u), -0.13, 0.20), rad = mix(0.056, 0.026, smoothstep(0.0, 0.11, hh));
    seen = mix(seen, vec3(0.50, 0.49, 0.45) * (0.55 + 0.45 * k.y), smoothstep(rad * 1.12, rad * 0.88, length(m - u * hh)) * bodies[i][3].x);
  }
  float e = shine + (1.0 - shine) * pow(1.0 - max(dot(n, o), 0.0), 5.0) * (shine / 0.045);
  vec3 c = matt * light * 0.50 * (1.0 - e) + seen * e * mix(k.x, 1.0, 0.4);
  color = vec4(shown(c), 1.0) * there;
}`;
  const FLOOR_V = HEAD + `
uniform vec4 view;
out vec3 at;
out vec2 screen;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  // From the pit's edge to the foot of the picture, as wide as the picture is.
  float deep = mix(${(EYE[2] - PIT).toFixed(3)}, 0.55, c.y);
  at = vec3(mix(-2.6, 2.6, c.x), 0.0, ${EYE[2].toFixed(2)} - deep);
  gl_Position = vec4((at.x - view.x * deep) * view.z * 2.0 - deep, (-${EYE[1].toFixed(2)} - view.y * deep) * view.w * 2.0 - deep, deep * 0.9 - 0.1, deep);
}`;
  const FLOOR_F = HEAD + HALL + `
in vec3 at;
uniform sampler2D below;
uniform vec2 size;
out vec4 color;
void main() {
  vec2 k = kept(at, vec3(0.0, 1.0, 0.0), -1);
  float dim = 1.0 - mix(k.x, 1.0, 0.10) * mix(k.y, 1.0, 0.42);
  // The varnish shows the pins upside down, sharp where they touch it and softer farther down.
  vec2 s = gl_FragCoord.xy / size;
  vec4 m = vec4(0.0);
  float all = 0.0;
  for (int i = -3; i <= 3; i++) for (int j = -1; j <= 1; j++) { float w = exp(-float(i * i) * 0.22 - float(j * j) * 0.5); m += w * textureLod(below, s + vec2(float(j) * 0.0011, float(i) * 0.0034), 1.0); all += w; }
  m /= all;
  vec3 o = normalize(vec3(${EYE.map((v) => v.toFixed(2)).join(", ")}) - at);
  float e = 0.10 + 0.90 * pow(1.0 - o.y, 5.0);
  float a = m.a * clamp(e * 1.0, 0.0, 0.55);
  float shade = dim * 0.80 * (1.0 - a);
  color = vec4(m.rgb / max(m.a, 0.001) * a + vec3(0.13, 0.055, 0.02) * shade, a + shade);
}`;

  /** A smooth line through `y` at the places `x`, whose bend never jumps: a jump would show as a kink in the highlight. */
  function spline(x, y) {
    const n = x.length, m = new Array(n).fill(0), c = new Array(n).fill(0), d = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      const a = x[i] - x[i - 1], b = x[i + 1] - x[i], w = 2 * (a + b) - a * c[i - 1];
      c[i] = b / w;
      d[i] = (6 * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a) - a * d[i - 1]) / w;
    }
    for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
    return (t) => {
      let i = 0;
      while (i < n - 2 && t > x[i + 1]) i++;
      const h = x[i + 1] - x[i], a = (x[i + 1] - t) / h, b = (t - x[i]) / h;
      return [a * y[i] + b * y[i + 1] + ((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h / 6, (y[i + 1] - y[i]) / h + ((1 - 3 * a * a) * m[i] + (3 * b * b - 1) * m[i + 1]) * h / 6];
    };
  }

  /** A solid of revolution: rings, each with how far out and up it is and which way it faces. */
  function pinShape() {
    const half = LINE.map(([h, r]) => [r * IN, h * IN - MIDDLE]), all = [...half, ...half.slice(0, -1).reverse().map(([r, h]) => [-r, h])]; // up one side and down the other, so the head is round
    const far = all.reduce((o, p, i) => (i ? [...o, o[i - 1] + Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1])] : [0]), []);
    const out = spline(far, all.map((p) => p[0])), up = spline(far, all.map((p) => p[1])), end = far[half.length - 1], foot = half[0];
    const rings = [[0, foot[1], 0, -1], [foot[0], foot[1], 0, -1]];
    for (let i = 0; i <= 120; i++) { const t = end * i / 120, [r, dr] = out(t), [h, dh] = up(t), l = Math.hypot(dr, dh); rings.push([Math.max(0, r), h, dh / l, -dr / l]); }
    return rings;
  }
  const ballShape = () => Array.from({ length: 41 }, (_, i) => { const a = Math.PI * (i / 40 - 0.5); return [R * Math.cos(a), R * Math.sin(a), Math.cos(a), Math.sin(a)]; });

  function start(box) {
    const img = box.querySelector(".lane-pins"), knob = box.querySelector("button");
    if (!img) return;
    let gl, canvas, look, shapes, held, mirrored, waking, failed = false, running = 0, last = 0, late = 0, clock = 0, spent = 0, aim = 0;
    let bodies = rack(), act = "rest", since = 0;
    /** The picture stays, and so there is nothing left for the button to do. */
    const fail = () => { failed = true; if (knob) knob.hidden = true; };

    function program(v, f) {
      const p = gl.createProgram();
      for (const [kind, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("the lane's shader did not build: " + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(" "));
      return new Proxy({ p }, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) });
    }

    function solid(rings, sides) {
      const vao = gl.createVertexArray(), v = [], t = [];
      rings.forEach((r) => { for (let i = 0; i <= sides; i++) v.push(...r, i / sides * 2 * Math.PI); });
      for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) { const a = r * (sides + 1) + i, b = a + sides + 1; t.push(a, b, a + 1, a + 1, b, b + 1); }
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      for (const [at, size, from] of [[0, 4, 0], [1, 1, 16]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, from); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(t), gl.STATIC_DRAW);
      return { vao, count: t.length };
    }

    function build() {
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
      if (!gl) throw new Error("no WebGL 2");
      canvas.addEventListener("webglcontextlost", () => { fail(); rest(); canvas.remove(); });
      look = { body: program(BODY_V, BODY_F), floor: program(FLOOR_V, FLOOR_F) };
      shapes = [solid(pinShape(), 56), solid(ballShape(), 64)];
      held = gl.createBuffer();
      shapes.forEach((s, i) => {
        gl.bindVertexArray(s.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, held);
        for (const [at, size, from] of [[2, 3, 0], [3, 4, 12], [4, 2, 28]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 36, from + i * 360); gl.vertexAttribDivisor(at, 1); }
      });
      shapes.bare = gl.createVertexArray();
      mirrored = { t: gl.createTexture(), f: gl.createFramebuffer(), d: gl.createRenderbuffer() };
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.CULL_FACE);
      img.after(canvas);
      fit();
    }

    const wake = () => { if (!waking) { waking = true; try { build(); } catch (e) { fail(); canvas?.remove(); } } };

    function fit() {
      if (!look) return;
      const { width, height } = box.getBoundingClientRect(), dense = Math.min(devicePixelRatio || 1, 2);
      if (!width || !height) return;
      const w = canvas.width = Math.round(width * dense), h = canvas.height = Math.round(height * dense);
      gl.bindTexture(gl.TEXTURE_2D, mirrored.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, mirrored.d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirrored.f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirrored.t, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrored.d);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      // The same part of the hall that `object-fit: cover` shows of the pictures.
      const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100), s = Math.max(width / SEEN[2], height / SEEN[3]);
      const wall = [0.2122, 0.6240, 0.4233]; // #7fcfae, as lane.css has it
      for (const k of ["body", "floor"]) {
        gl.useProgram(look[k].p);
        gl.uniform4f(look[k].view, SEEN[0] + (SEEN[2] - width / s) * px, SEEN[1] + (SEEN[3] - height / s) * (1 - py), s / width, s / height);
        gl.uniform3fv(look[k].wall, wall);
        gl.uniform3f(look[k].maple, 0.60, 0.37, 0.17);
      }
      gl.uniform2f(look.floor.size, w, h);
    }

    function draw() {
      const each = new Float32Array(99), told = new Float32Array(176);
      for (let i = 0; i < 11; i++) {
        const b = bodies[i], there = b ? b.there ?? 1 : 0;
        if (b) { each.set([...b.p, ...b.q, i, there], i * 9); told.set(stem(b.q), i * 16); told.set(b.p, i * 16 + 4); }
        told[i * 16 + 12] = there;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, held);
      gl.bufferData(gl.ARRAY_BUFFER, each, gl.DYNAMIC_DRAW);
      for (const k of ["body", "floor"]) { gl.useProgram(look[k].p); gl.uniformMatrix4fv(look[k].bodies, false, told); }
      const all = (way) => {
        gl.useProgram(look.body.p);
        gl.uniform1f(look.body.mirror, way);
        gl.cullFace(way > 0 ? gl.BACK : gl.FRONT);
        shapes.forEach((s, i) => { if (i && !bodies[10]) return; gl.bindVertexArray(s.vao); gl.drawElementsInstanced(gl.TRIANGLES, s.count, gl.UNSIGNED_SHORT, 0, i ? 1 : 10); });
      };
      gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirrored.f);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      all(-1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, mirrored.t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(look.floor.p);
      gl.bindVertexArray(shapes.bare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.CULL_FACE);
      all(1);
    }

    function rest() {
      cancelAnimationFrame(running);
      running = 0;
      act = "rest";
      bodies = rack();
      box.removeAttribute("data-live");
    }

    const ease = (t) => 1 - (1 - t) ** 3;
    /** What happens after the throw: they fall, those that fell fade, and ten more come down on their spots. */
    function play(h) {
      since += h;
      if (act === "fall") {
        clock = Math.min(clock + h * PACE, spent + 0.02);
        let moving = true;
        while (spent < clock) { moving = fall(bodies, 1 / 960, spent > 1.0 ? 2.5 * (spent - 1.0) : 0); spent += 1 / 960; }
        if (!moving || since > 3.1) { act = "clear"; since = 0; }
      } else if (act === "clear") {
        for (const b of bodies) b.there = Math.max(0, 1 - since / 0.3);
        if (since >= 0.3) { act = "set"; since = 0; bodies = rack(); }
      }
      if (act === "set") {
        const t = Math.min(1, since / 0.85);
        for (const b of bodies) { b.p[1] = MIDDLE + 0.62 * (1 - ease(t)); b.there = 1; }
        if (t >= 1) act = "done";
      }
    }

    function frame(t) {
      late += (Math.min(0.5, (t - last) / 1000) - late) * 0.08;
      if (late > SLOW) { fail(); return rest(); }
      const h = Math.min(0.034, Math.max(0.001, (t - last) / 1000));
      last = t;
      play(h);
      draw();
      box.setAttribute("data-live", "");
      box.setAttribute("data-known", "");
      if (act === "done") return rest();
      running = requestAnimationFrame(frame);
    }

    /** Send the ball from `x` across the floor toward `to`, both in metres from the head pin's line. */
    function roll(x, to, speed = 5.4) {
      if (failed || calm.matches || running) return;
      wake();
      if (failed) return;
      bodies = rack();
      bodies.push(ball(x, speed, (to - x) / 1.15, 0));
      act = "fall";
      since = clock = spent = late = 0;
      last = performance.now();
      running = requestAnimationFrame(frame);
    }

    // A press rolls the ball at the place pressed; a flick rolls it harder. A finger may still scroll the page.
    let from = null;
    const across = (e) => { const r = canvas?.getBoundingClientRect() ?? box.getBoundingClientRect(), [px] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100), s = Math.max(r.width / SEEN[2], r.height / SEEN[3]); return (SEEN[0] + (SEEN[2] - r.width / s) * px + (e.clientX - r.left) / s) * EYE[2]; };
    box.addEventListener("pointerdown", (e) => { if (!e.button && !e.target.closest("a, button")) from = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
    box.addEventListener("pointerup", (e) => {
      if (from?.id !== e.pointerId) return;
      const quick = Math.hypot(e.clientX - from.x, e.clientY - from.y) / Math.max(30, e.timeStamp - from.t);
      from = null;
      const to = Math.max(-0.5, Math.min(0.5, across(e)));
      roll(to * 0.35 + 0.07, to, Math.min(8, 5.2 + quick * 1.6));
    });
    box.addEventListener("pointercancel", () => { from = null; });

    // From the keyboard: the arrows choose where it goes, and Space or Enter rolls it.
    if (knob) {
      knob.hidden = calm.matches;
      knob.addEventListener("click", () => roll(0.10 + aim * 0.35, aim + 0.03));
      knob.addEventListener("keydown", (e) => {
        const way = { ArrowRight: 0.12, ArrowLeft: -0.12 }[e.key];
        if (!way) return;
        e.preventDefault();
        aim = Math.max(-0.45, Math.min(0.45, aim + way));
        roll(aim * 0.35 + 0.05, aim);
      });
    }

    new ResizeObserver(() => { if (look && !failed) { rest(); fit(); } }).observe(box);
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && look) rest(); }).observe(box);
    calm.addEventListener("change", () => { if (knob) knob.hidden = calm.matches; if (calm.matches) rest(); });
    addEventListener("pagehide", (e) => { rest(); if (!e.persisted) gl?.getExtension("WEBGL_lose_context")?.loseContext(); });
    // For tools/capture-live-still.mjs: the ten standing pins, drawn by the script and not by the picture.
    box.addEventListener("lane:stand", () => { wake(); if (!failed) { draw(); box.setAttribute("data-live", ""); } });
  }

  for (const box of document.querySelectorAll(".lane")) start(box);
})();
