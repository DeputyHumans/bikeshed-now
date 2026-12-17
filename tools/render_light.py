# SPDX-License-Identifier: Apache-2.0
"""A small path tracer for the pictures of the built-in designs: triangles, soft lamps, and a surface described per object (SPEC §25).

Used by tools/render-<design>.py, never by the product. It needs

    pip install numpy==2.5.5 scipy==1.18.1 pillow==13.0.0 numba==0.68.1

A scene is a list of meshes, a list of lamps (flat rectangles of light), a sky and
a camera. What a surface looks like is a function of the scene's own, `surface`,
compiled by numba: given the object, the place and the direction it faces, it
answers a colour, how rough it is along and across its grain, how much it
reflects, and how much light comes through it.

Light is followed backwards from the camera, as it would travel: it bounces
between things, so a fold lights the fold beside it, and a lamp is as soft as it
is large. Every random number comes from the pixel's own place, so one machine
draws the same picture every time.
"""

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

TAU = 2 * math.pi


# --- vectors, as tuples ------------------------------------------------------


@njit(inline="always")
def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


@njit(inline="always")
def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


@njit(inline="always")
def mul(a, s):
    return (a[0] * s, a[1] * s, a[2] * s)


@njit(inline="always")
def times(a, b):
    return (a[0] * b[0], a[1] * b[1], a[2] * b[2])


@njit(inline="always")
def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


@njit(inline="always")
def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


@njit(inline="always")
def unit(a):
    s = 1 / math.sqrt(max(dot(a, a), 1e-24))
    return (a[0] * s, a[1] * s, a[2] * s)


@njit(inline="always")
def mix(a, b, k):
    return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)


@njit(inline="always")
def step(a, b, x):
    """0 at `a`, 1 at `b`, with no corner at either."""
    q = min(max((x - a) / (b - a), 0.0), 1.0)
    return q * q * (3 - 2 * q)


# --- noise, for surfaces -----------------------------------------------------


@njit(inline="always")
def scatter(i, j, k, seed):
    """A number from 0 to 1 that belongs to one cell."""
    h = np.uint32((i * 374761393 + j * 668265263 + k * 2147483647 + seed * 1274126177) & 0xFFFFFFFF)
    h = np.uint32(((int(h) ^ (int(h) >> 13)) * 1274126177) & 0xFFFFFFFF)
    h = np.uint32(((int(h) ^ (int(h) >> 16)) * 2246822519) & 0xFFFFFFFF)
    return (int(h) ^ (int(h) >> 13)) / 4294967296.0


@njit
def noise(x, y, z, seed):
    """Smooth hills from -1 to 1, one a cell."""
    i, j, k = math.floor(x), math.floor(y), math.floor(z)
    a, b, c = x - i, y - j, z - k
    a, b, c = a * a * a * (a * (a * 6 - 15) + 10), b * b * b * (b * (b * 6 - 15) + 10), c * c * c * (c * (c * 6 - 15) + 10)
    total = 0.0
    for p in range(2):
        for q in range(2):
            for r in range(2):
                w = (a if p else 1 - a) * (b if q else 1 - b) * (c if r else 1 - c)
                total += w * scatter(int(i) + p, int(j) + q, int(k) + r, seed)
    return 2 * total - 1


@njit
def hills(x, y, z, seed, octaves):
    total, size, weight = 0.0, 1.0, 0.0
    for k in range(octaves):
        total += noise(x / size, y / size, z / size, seed + 17 * k) * size
        weight += size
        size *= 0.5
    return total / weight


# --- the tree of boxes that finds what a ray meets ---------------------------


@njit
def _tree(low, high, middle):
    """Sort the triangles into boxes inside boxes, at most four to a box, cutting each where the rays will pay least."""
    n = len(middle)
    order = np.arange(n)
    nodes_low, nodes_high = np.zeros((2 * n, 3)), np.zeros((2 * n, 3))
    first, count = np.zeros(2 * n, np.int32), np.zeros(2 * n, np.int32)
    todo = [(0, 0, n)]
    used = 1
    while todo:
        node, a, b = todo.pop()
        lo, hi = np.full(3, 1e30), np.full(3, -1e30)
        clo, chi = np.full(3, 1e30), np.full(3, -1e30)
        for i in range(a, b):
            t = order[i]
            for k in range(3):
                lo[k], hi[k] = min(lo[k], low[t, k]), max(hi[k], high[t, k])
                clo[k], chi[k] = min(clo[k], middle[t, k]), max(chi[k], middle[t, k])
        nodes_low[node], nodes_high[node] = lo, hi
        axis = int(np.argmax(chi - clo))
        if b - a <= 4 or chi[axis] - clo[axis] < 1e-12:
            first[node], count[node] = a, b - a
            continue
        bins = 16
        size = np.zeros(bins, np.int64)
        blo, bhi = np.full((bins, 3), 1e30), np.full((bins, 3), -1e30)
        scale = bins / (chi[axis] - clo[axis]) * 0.999999
        for i in range(a, b):
            t = order[i]
            k = int((middle[t, axis] - clo[axis]) * scale)
            size[k] += 1
            for j in range(3):
                blo[k, j], bhi[k, j] = min(blo[k, j], low[t, j]), max(bhi[k, j], high[t, j])
        best, cut = 1e300, -1
        for c in range(1, bins):
            cost = 0.0
            for side in range(2):
                r0, r1 = (0, c) if side == 0 else (c, bins)
                m, l, h = 0, np.full(3, 1e30), np.full(3, -1e30)
                for k in range(r0, r1):
                    if size[k]:
                        m += size[k]
                        for j in range(3):
                            l[j], h[j] = min(l[j], blo[k, j]), max(h[j], bhi[k, j])
                if m:
                    e = h - l
                    cost += m * (e[0] * e[1] + e[1] * e[2] + e[2] * e[0])
            if cost < best:
                best, cut = cost, c
        i, j = a, b - 1
        while i <= j:
            if int((middle[order[i], axis] - clo[axis]) * scale) < cut:
                i += 1
            else:
                order[i], order[j] = order[j], order[i]
                j -= 1
        if i == a or i == b:
            i = (a + b) // 2
        first[node], count[node] = used, 0
        todo.append((used, a, i))
        todo.append((used + 1, i, b))
        used += 2
    return order, nodes_low[:used], nodes_high[:used], first[:used], count[:used]


class Mesh:
    """Points, the triangles between them, and at each point the way it faces and its place on the surface."""

    def __init__(self, points, triangles, normals=None, places=None, thing: int = 0):
        self.p = np.asarray(points, float)
        self.t = np.asarray(triangles, np.int64)
        self.n = np.asarray(normals, float) if normals is not None else smooth_normals(self.p, self.t)
        self.uv = np.asarray(places, float) if places is not None else np.zeros((len(self.p), 2))
        self.thing = thing

    def moved(self, matrix=None, by=(0, 0, 0)) -> "Mesh":
        m = np.eye(3) if matrix is None else np.asarray(matrix, float)
        n = self.n @ np.linalg.inv(m)
        return Mesh(self.p @ m.T + np.asarray(by, float), self.t, n / np.linalg.norm(n, axis=1)[:, None], self.uv, self.thing)


def smooth_normals(p, t):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    n = np.zeros_like(p)
    for k in range(3):
        np.add.at(n, t[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-30)[:, None]


def sheet(grid, places=None, thing: int = 0, around: bool = False) -> Mesh:
    """A mesh from rows and columns of points. `around` joins the last column to the first."""
    rows, columns = grid.shape[:2]
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(columns if around else columns - 1), indexing="ij")
    k = (j + 1) % columns
    a, b, c, d = i * columns + j, i * columns + k, (i + 1) * columns + k, (i + 1) * columns + j
    t = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])
    return Mesh(grid.reshape(-1, 3), t, None, None if places is None else places.reshape(-1, 2), thing)


class Scene:
    def __init__(self, meshes: list[Mesh]):
        starts = np.cumsum([0] + [len(m.p) for m in meshes])
        p, n, uv = (np.concatenate([getattr(m, k) for m in meshes]) for k in ("p", "n", "uv"))
        t = np.concatenate([m.t + s for m, s in zip(meshes, starts)])
        thing = np.concatenate([np.full(len(m.t), m.thing) for m in meshes])
        corners = p[t]
        order, *tree = _tree(corners.min(1), corners.max(1), corners.mean(1))
        t, thing = t[order], thing[order]
        a = p[t[:, 0]]
        self.data = (a, p[t[:, 1]] - a, p[t[:, 2]] - a, n[t], uv[t], thing.astype(np.int32), *tree)


@njit
def meet(data, o, d, far, stack, any_):
    """The nearest triangle along a ray, or with `any_` the first one found: how far, which, and where on it."""
    a, e1, e2, _, _, _, low, high, first, count = data
    inv = (1 / (d[0] if abs(d[0]) > 1e-12 else 1e-12), 1 / (d[1] if abs(d[1]) > 1e-12 else 1e-12), 1 / (d[2] if abs(d[2]) > 1e-12 else 1e-12))
    best, which, bu, bv = far, -1, 0.0, 0.0
    top = 0
    stack[0] = 0
    while top >= 0:
        node = stack[top]
        top -= 1
        near, end = 1e-6, best
        for k in range(3):
            t0, t1 = (low[node, k] - o[k]) * inv[k], (high[node, k] - o[k]) * inv[k]
            if t0 > t1:
                t0, t1 = t1, t0
            near, end = max(near, t0), min(end, t1)
        if near > end:
            continue
        if count[node] == 0:
            l = first[node]
            stack[top + 1], stack[top + 2] = l, l + 1
            top += 2
            continue
        for i in range(first[node], first[node] + count[node]):
            b, c = (e1[i, 0], e1[i, 1], e1[i, 2]), (e2[i, 0], e2[i, 1], e2[i, 2])
            q = cross(d, c)
            det = dot(b, q)
            if abs(det) < 1e-18:
                continue
            f = 1 / det
            s = (o[0] - a[i, 0], o[1] - a[i, 1], o[2] - a[i, 2])
            u = f * dot(s, q)
            if u < 0 or u > 1:
                continue
            r = cross(s, b)
            v = f * dot(d, r)
            if v < 0 or u + v > 1:
                continue
            t = f * dot(c, r)
            if 1e-6 < t < best:
                best, which, bu, bv = t, i, u, v
                if any_:
                    return best, which, bu, bv
    return best, which, bu, bv


# --- how a surface sends light on --------------------------------------------


MULTIPLY, ADD = np.uint64(6364136223846793005), np.uint64(1442695040888963407)
BITS18, BITS27, BITS59, BITS32, LOW32 = np.uint64(18), np.uint64(27), np.uint64(59), np.uint64(32), np.uint64(0xFFFFFFFF)


@njit(inline="always")
def _draw(rng):
    """The next random number from this pixel's own sequence."""
    s = rng[0]
    rng[0] = s * MULTIPLY + ADD
    x = (((s >> BITS18) ^ s) >> BITS27) & LOW32
    r = s >> BITS59
    x = ((x >> r) | (x << (BITS32 - r))) & LOW32
    return float(x) / 4294967296.0


@njit(inline="always")
def _frame(n, along):
    """Three directions at right angles: along the grain, across it, and out of the surface."""
    t = sub(along, mul(n, dot(along, n)))
    if dot(t, t) < 1e-12:
        t = cross(n, (0.0, 1.0, 0.0) if abs(n[1]) < 0.9 else (1.0, 0.0, 0.0))
    t = unit(t)
    return t, cross(n, t), n


@njit(inline="always")
def _spread(h, au, av):
    e = (h[0] / au) ** 2 + (h[1] / av) ** 2 + h[2] ** 2
    return 1 / (math.pi * au * av * e * e)


@njit(inline="always")
def _hidden(w, au, av):
    z = max(abs(w[2]), 1e-6)
    return (-1 + math.sqrt(1 + ((au * w[0]) ** 2 + (av * w[1]) ** 2) / (z * z))) / 2


@njit(inline="always")
def _edge(c):
    """How much more a surface reflects when it is seen along itself."""
    m = min(max(1 - c, 0.0), 1.0)
    return m * m * m * m * m


@njit
def _send(m, wi, wo):
    """How much of the light arriving along `wi` leaves along `wo`, and how likely `_pick` is to choose `wi`."""
    colour, au, av, f0, metal, through, coat, sheen = (m[0], m[1], m[2]), m[3], m[4], m[5], m[6], m[7], m[8], m[9]
    chance_coat, chance_shine, chance_matt = _chances(m, wo)
    if wi[2] <= 0:
        k = through * (1 - metal) / math.pi * (1 - f0)
        return mul(colour, k), chance_matt * through * abs(wi[2]) / math.pi
    h = unit(add(wi, wo))
    c = max(dot(wi, h), 0.0)
    e = _edge(c)
    d, lo, li = _spread(h, au, av), _hidden(wo, au, av), _hidden(wi, au, av)
    g = d / (max((1 + lo + li), 1e-6) * 4 * max(wi[2], 1e-5) * max(wo[2], 1e-5))
    f = (f0 + (1 - f0) * e) * (1 - metal)
    s = (f + metal * (colour[0] + (1 - colour[0]) * e), f + metal * (colour[1] + (1 - colour[1]) * e), f + metal * (colour[2] + (1 - colour[2]) * e))
    out = mul(s, g)
    matt = (1 - metal) * (1 - through) * (1 - f) / math.pi
    out = add(out, mul(colour, matt + sheen * _edge(wo[2]) * 0.8 * (1 - 0.6 * wi[2]) / math.pi * 3))
    chance = chance_shine * d * h[2] / max(4 * c, 1e-6) + chance_matt * (1 - through) * wi[2] / math.pi
    if coat > 0:
        a = m[10]
        dc = _spread(h, a, a)
        fc = (0.04 + 0.96 * e) * coat
        gc = dc / (max((1 + _hidden(wo, a, a) + _hidden(wi, a, a)), 1e-6) * 4 * max(wi[2], 1e-5) * max(wo[2], 1e-5))
        out = add(mul(out, 1 - fc), (fc * gc, fc * gc, fc * gc))
        chance += chance_coat * dc * h[2] / max(4 * c, 1e-6)
    return out, chance


@njit(inline="always")
def _chances(m, wo):
    e = _edge(wo[2])
    coat = m[8] * (0.04 + 0.96 * e) * 2
    bright = 0.3 * m[0] + 0.6 * m[1] + 0.1 * m[2]
    shine = (m[5] + (1 - m[5]) * e) * (1 - m[6]) + m[6] * bright
    matt = bright * (1 - m[6]) + 0.04 * (1 - m[6])
    total = coat + shine + matt + 1e-9
    return coat / total, shine / total, matt / total


@njit
def _pick(m, wo, rng):
    """A direction for the light to have come from, chosen where this surface listens most."""
    chance_coat, chance_shine, _ = _chances(m, wo)
    r, a, b = _draw(rng), _draw(rng), _draw(rng)
    if r < chance_coat + chance_shine:
        au, av = (m[10], m[10]) if r < chance_coat else (m[3], m[4])
        turn = TAU * b
        k = math.sqrt(a / max(1 - a, 1e-9))
        h = unit((au * k * math.cos(turn), av * k * math.sin(turn), 1.0))
        return sub(mul(h, 2 * dot(wo, h)), wo)
    k, turn = math.sqrt(a), TAU * b
    w = (k * math.cos(turn), k * math.sin(turn), math.sqrt(max(1 - a, 0.0)))
    if _draw(rng) < m[7]:
        return (w[0], w[1], -w[2])
    return w


# --- following the light -----------------------------------------------------


@njit
def _lamp_at(lamps, o, d, far):
    """The lamp a ray runs into, if it does before `far`: its light, and how likely it was to be chosen."""
    for i in range(len(lamps)):
        n = (lamps[i, 9], lamps[i, 10], lamps[i, 11])
        c = dot(d, n)
        if c >= -1e-6:
            continue
        q = (lamps[i, 0] - o[0], lamps[i, 1] - o[1], lamps[i, 2] - o[2])
        t = dot(q, n) / c
        if t <= 1e-6 or t >= far:
            continue
        r = sub(mul(d, t), q)
        u, v = (lamps[i, 3], lamps[i, 4], lamps[i, 5]), (lamps[i, 6], lamps[i, 7], lamps[i, 8])
        a, b = dot(r, u) / dot(u, u), dot(r, v) / dot(v, v)
        if abs(a) <= 1 and abs(b) <= 1:
            soft = 1.0
            if lamps[i, 16] > 0:  # a lamp that fades toward its rim, as a softbox does
                soft = step(1, 1 - lamps[i, 16], abs(a)) * step(1, 1 - lamps[i, 16], abs(b))
            return (lamps[i, 12] * soft, lamps[i, 13] * soft, lamps[i, 14] * soft), t * t / (-c * lamps[i, 15]) / len(lamps), t
    return (0.0, 0.0, 0.0), 0.0, -1.0


@njit
def _follow(data, lamps, surface, sky, tex, o, d, rng, stack, bounces):
    light, carried = (0.0, 0.0, 0.0), (1.0, 1.0, 1.0)
    last = -1.0  # how likely the last bounce was, or less than nothing from the camera
    seen = 0.0
    thing0 = -1
    for bounce in range(bounces):
        far, i, u, v = meet(data, o, d, 1e30, stack, False)
        glow, chance, at = _lamp_at(lamps, o, d, far)
        if at > 0 and last >= 0:
            w = last * last / (last * last + chance * chance)
            part = times(carried, mul(glow, w))
            light = add(light, (min(part[0], 12.0), min(part[1], 12.0), min(part[2], 12.0)))
            break
        if i < 0:
            if last >= 0:
                light = add(light, times(carried, sky(tex, d)))
            break
        _, e1, e2, ns, uvs, things = data[:6]
        w = 1 - u - v
        p = add(o, mul(d, far))
        n = unit((w * ns[i, 0, 0] + u * ns[i, 1, 0] + v * ns[i, 2, 0], w * ns[i, 0, 1] + u * ns[i, 1, 1] + v * ns[i, 2, 1], w * ns[i, 0, 2] + u * ns[i, 1, 2] + v * ns[i, 2, 2]))
        b, c = (e1[i, 0], e1[i, 1], e1[i, 2]), (e2[i, 0], e2[i, 1], e2[i, 2])
        true = unit(cross(b, c))
        s = (w * uvs[i, 0, 0] + u * uvs[i, 1, 0] + v * uvs[i, 2, 0], w * uvs[i, 0, 1] + u * uvs[i, 1, 1] + v * uvs[i, 2, 1])
        du1, du2 = uvs[i, 1, 0] - uvs[i, 0, 0], uvs[i, 2, 0] - uvs[i, 0, 0]
        dv1, dv2 = uvs[i, 1, 1] - uvs[i, 0, 1], uvs[i, 2, 1] - uvs[i, 0, 1]
        det = du1 * dv2 - du2 * dv1
        along = (1.0, 0.0, 0.0) if abs(det) < 1e-20 else mul(sub(mul(b, dv2), mul(c, dv1)), 1 / det)
        if dot(true, n) < 0:
            true = mul(true, -1.0)
        back = dot(true, d) > 0
        if back:
            n, true = mul(n, -1.0), mul(true, -1.0)
        m, bent = surface(tex, int(things[i]), p, n, unit(along), s, back, mul(d, -1.0))
        if bounce == 0:
            seen, thing0 = 1.0, int(things[i])
        # A normal that faces away from the eye is turned until it just does not.
        k = dot(bent, d)
        if k > -0.02:
            bent = unit(sub(bent, mul(d, k + 0.02)))
        T, B, N = _frame(bent, along)
        wo = (-dot(d, T), -dot(d, B), -dot(d, N))
        light = add(light, times(carried, (m[11], m[12], m[13])))
        here = add(p, mul(true, 1e-5 * (1 + far)))
        under = add(p, mul(true, -1e-5 * (1 + far)))

        # One lamp, one place on it.
        j = min(int(_draw(rng) * len(lamps)), len(lamps) - 1)
        a, b2 = 2 * _draw(rng) - 1, 2 * _draw(rng) - 1
        q = (lamps[j, 0] + a * lamps[j, 3] + b2 * lamps[j, 6], lamps[j, 1] + a * lamps[j, 4] + b2 * lamps[j, 7], lamps[j, 2] + a * lamps[j, 5] + b2 * lamps[j, 8])
        to = sub(q, p)
        r2 = dot(to, to)
        to = mul(to, 1 / math.sqrt(r2))
        c2 = -dot(to, (lamps[j, 9], lamps[j, 10], lamps[j, 11]))
        if c2 > 0:
            wi = (dot(to, T), dot(to, B), dot(to, N))
            side = dot(to, true)
            if side * wi[2] > 0:
                f, chance_b = _send(m, wi, wo)
                if f[0] + f[1] + f[2] > 0:
                    start = here if side > 0 else under
                    _, blocked, _, _ = meet(data, start, to, math.sqrt(r2) * 0.9999, stack, True)
                    if blocked < 0:
                        chance_l = r2 / (c2 * lamps[j, 15]) / len(lamps)
                        w2 = chance_l * chance_l / (chance_l * chance_l + chance_b * chance_b)
                        soft = 1.0
                        if lamps[j, 16] > 0:
                            soft = step(1, 1 - lamps[j, 16], abs(a)) * step(1, 1 - lamps[j, 16], abs(b2))
                        k2 = abs(wi[2]) * w2 / chance_l * soft
                        part = times(carried, times(f, (lamps[j, 12] * k2, lamps[j, 13] * k2, lamps[j, 14] * k2)))
                        light = add(light, (min(part[0], 12.0), min(part[1], 12.0), min(part[2], 12.0)))

        wi = _pick(m, wo, rng)
        f, last = _send(m, wi, wo)
        if last < 1e-9:
            break
        d = add(add(mul(T, wi[0]), mul(B, wi[1])), mul(N, wi[2]))
        side = dot(d, true)
        if side * wi[2] <= 0:
            break
        o = here if side > 0 else under
        carried = times(carried, mul(f, abs(wi[2]) / last))
        most = max(carried[0], carried[1], carried[2])
        if bounce > 2:
            if _draw(rng) > min(most, 0.95):
                break
            carried = mul(carried, 1 / min(most, 0.95))
    return light, seen, thing0


@njit
def _floor_light(data, lamps, sky, tex, p, n, rng, stack):
    """The light on one place of the floor, with the things above it and as if they were not there."""
    shade, open_ = 0.0, 0.0
    j = min(int(_draw(rng) * len(lamps)), len(lamps) - 1)
    u, v = 2 * _draw(rng) - 1, 2 * _draw(rng) - 1
    q = (lamps[j, 0] + u * lamps[j, 3] + v * lamps[j, 6], lamps[j, 1] + u * lamps[j, 4] + v * lamps[j, 7], lamps[j, 2] + u * lamps[j, 5] + v * lamps[j, 8])
    way = sub(q, p)
    far2 = dot(way, way)
    to = mul(way, 1 / math.sqrt(far2))
    falls = max(-dot(to, (lamps[j, 9], lamps[j, 10], lamps[j, 11])), 0.0) * max(dot(to, n), 0.0)
    e = falls / far2 * lamps[j, 15] * len(lamps) * (lamps[j, 12] + lamps[j, 13] + lamps[j, 14]) / 3 / math.pi
    if e > 0:
        open_ += e
        if meet(data, p, to, math.sqrt(far2), stack, True)[1] < 0:
            shade += e
    k, turn = math.sqrt(_draw(rng)), TAU * _draw(rng)
    t, b, _ = _frame(n, (1.0, 0.0, 0.0))
    w = add(add(mul(t, k * math.cos(turn)), mul(b, k * math.sin(turn))), mul(n, math.sqrt(1 - k * k)))
    h = sky(tex, w)
    e = (h[0] + h[1] + h[2]) / 3
    open_ += e
    if meet(data, p, w, 1e30, stack, True)[1] < 0:
        shade += e
    return shade, open_


@njit
def _pixel(data, lamps, surface, sky, tex, eye, right, down, forward, wide, tall, flat, samples, bounces, floor, lens, focus, seed, x, y, out, stack, rng):
    rng[0] = np.uint64(((y * 73856093) ^ (x * 19349663)) + seed * 83492791 + 1)
    for _ in range(4):
        _draw(rng)
    r, g, b, a, shade, open_ = 0.0, 0.0, 0.0, 0.0, 0.0, 0.0
    side = int(math.sqrt(samples))
    n = (floor[0], floor[1], floor[2])
    for s in range(side * side):
        # A gentle filter, so an edge falls over one pixel and a half.
        jx, jy = (s % side + _draw(rng)) / side, (s // side + _draw(rng)) / side
        px = (x + 0.5 + 1.5 * (jx - 0.5)) / wide * 2 - 1
        py = ((y + 0.5 + 1.5 * (jy - 0.5)) / tall * 2 - 1) * tall / wide
        across = add(mul(right, px), mul(down, py))
        if flat:
            o, d = add(eye, across), forward
        else:
            o, d = eye, unit(add(forward, across))
            if lens > 0:
                aim = add(eye, mul(d, focus / dot(d, forward)))
                k, turn = lens * math.sqrt(_draw(rng)), TAU * _draw(rng)
                o = add(eye, add(mul(unit(right), k * math.cos(turn)), mul(unit(down), k * math.sin(turn))))
                d = unit(sub(aim, o))
        c, seen, _ = _follow(data, lamps, surface, sky, tex, o, d, rng, stack, bounces)
        r, g, b, a = r + c[0] * seen, g + c[1] * seen, b + c[2] * seen, a + seen
        # The floor is not drawn, only the shade on it.
        if seen == 0 and floor[3] != 0 and abs(dot(d, n)) > 1e-9:
            t = (floor[3] - dot(o, n)) / dot(d, n)
            if t > 0:
                lit, all_ = _floor_light(data, lamps, sky, tex, add(o, mul(d, t * 0.99999)), n, rng, stack)
                shade, open_ = shade + lit, open_ + all_
    k = 1 / (side * side)
    out[y, x, 0], out[y, x, 1], out[y, x, 2], out[y, x, 3], out[y, x, 4], out[y, x, 5] = r * k, g * k, b * k, a * k, shade * k, open_ * k


@njit(parallel=True)
def _expose(data, lamps, surface, sky, tex, eye, right, down, forward, wide, tall, flat, samples, bounces, floor, lens, focus, seed):
    out = np.zeros((tall, wide, 6))
    for y in prange(tall):
        stack, rng = np.zeros(96, np.int32), np.zeros(1, np.uint64)
        for x in range(wide):
            _pixel(data, lamps, surface, sky, tex, eye, right, down, forward, wide, tall, flat, samples, bounces, floor, lens, focus, seed, x, y, out, stack, rng)
    return out


@njit
def dark(tex, d):
    """No light but the lamps."""
    return (0.0, 0.0, 0.0)


def lamp(middle, toward, wide, tall, light, up=(0, 1, 0), fade=0.0):
    """A flat rectangle of light at `middle`, facing `toward`, with a fading rim."""
    m, f = np.asarray(middle, float), np.asarray(toward, float) - np.asarray(middle, float)
    f /= np.linalg.norm(f)
    u = np.cross(np.asarray(up, float), f)
    if np.linalg.norm(u) < 1e-6:
        u = np.cross([1.0, 0, 0], f)
    u /= np.linalg.norm(u)
    v = np.cross(f, u)
    return np.array([*m, *(u * wide / 2), *(v * tall / 2), *f, *light, wide * tall, fade], float)


class Camera:
    """An eye at `eye` looking at `at`. `span` is how much of the world its width takes in at that distance."""

    def __init__(self, eye, at, span: float, up=(0, 1, 0), flat: bool = False, lens: float = 0.0, focus=None):
        self.eye, at = np.asarray(eye, float), np.asarray(at, float)
        f = at - self.eye
        away = np.linalg.norm(f)
        self.f = f / away
        r = np.cross(self.f, np.asarray(up, float))
        r /= np.linalg.norm(r)
        size = span / 2 if flat else span / 2 / away
        self.r, self.d = r * size, -np.cross(r, self.f) * size
        self.flat, self.lens = flat, lens
        self.focus = away if focus is None else float(np.dot(np.asarray(focus, float) - self.eye, self.f))


def expose(scene: Scene, lamps, surface, camera: Camera, wide: int, tall: int, samples: int = 64, sky=dark, tex=(np.zeros(1),), bounces: int = 6, floor=None, seed: int = 1):
    """Light, cover and shade for every pixel: an array (tall, wide, 5), the colour already multiplied by its cover.

    `floor` is a plane (the way it faces, and how far out along that), seen only as the shade that falls on it.
    """
    t = lambda a: tuple(float(x) for x in a)
    plane = np.array([*floor[0], floor[1] if floor[1] else 1e-9], float) if floor else np.zeros(4)
    raw = _expose(scene.data, np.stack(lamps), surface, sky, tex, t(camera.eye), t(camera.r), t(camera.d), t(camera.f), wide, tall, camera.flat, samples, bounces, plane, camera.lens, camera.focus, seed)
    shade = np.where(raw[..., 5] > 1e-9, 1 - raw[..., 4] / np.maximum(raw[..., 5], 1e-9), 0) * (1 - raw[..., 3])
    return np.concatenate([raw[..., :4], shade[..., None]], -1)


# --- from light to a picture -------------------------------------------------


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)


def linear(colour: str):
    """A colour written as #rrggbb, in linear light."""
    c = np.array([int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return tuple(float(x) for x in np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))


def film(c, exposure: float = 1.0, shoulder: float = 0.72):
    """Leave the dark and the middle as they are, and bend what is brighter than `shoulder` gently toward white."""
    c = np.clip(c, 0, None) * exposure
    room = 1 - shoulder
    return np.where(c <= shoulder, c, shoulder + room * (1 - np.exp(-(np.maximum(c, shoulder) - shoulder) / room)))


def picture(raw, exposure: float = 1.0, shade: float = 0.0, shade_colour=(0.0, 0.0, 0.0), shoulder: float = 0.72, wall=None, alone: bool = False):
    """An RGBA picture from what `expose` answers, with the shade on the floor laid under the things.

    With `alone`, for one small thing in the middle of its picture, the shade dies away in an oval. Let go along the
    picture's straight sides, it would show as a faint square on a plain page. With `wall`, an sRGB colour, the floor is
    that colour to the picture's edges and the picture is RGB.
    """
    cover = np.clip(raw[..., 3:4], 0, 1)
    c = srgb(film(raw[..., :3] / np.maximum(cover, 1e-5), exposure, shoulder))
    # The shade is gone by the picture's own edge, so a page never shows where the picture ends.
    tall, wide = raw.shape[:2]
    rim = min(tall, wide) * 0.14
    y, x = np.minimum(np.arange(tall), np.arange(tall)[::-1]), np.minimum(np.arange(wide), np.arange(wide)[::-1])
    soft = np.clip(np.minimum(y[:, None], x[None, :]) / rim, 0, 1)[..., None] if wall is None else np.ones((tall, wide, 1))
    if alone:
        away = np.hypot((np.arange(tall) + 0.5)[:, None] / tall * 2 - 1, (np.arange(wide) + 0.5)[None, :] / wide * 2 - 1)
        soft = np.clip((1 - away) / 0.5, 0, 1)[..., None]
    # What is left of the sampling shows as grain in the shade, which nobody sees and which weighs more than the thing itself.
    bare = 1 - cover[..., 0]
    calm = gaussian_filter(raw[..., 4], 3) / np.maximum(gaussian_filter(bare, 3), 1e-4) * bare
    under = np.clip(calm[..., None] * shade, 0, 1) * soft * soft * (3 - 2 * soft)
    alpha = np.clip(cover + under, 0, 1)
    tint = np.asarray(shade_colour, float)
    if wall is not None:
        return c * cover + tint * under + np.asarray(wall, float) * (1 - alpha)
    c = (c * cover + tint * under) / np.maximum(alpha, 1e-5)
    return np.concatenate([np.where(alpha > 0.002, c, 0), np.where(alpha > 0.002, alpha, 0)], -1)


def write(path: Path, image, quality: int = 84, alpha: int = 100) -> None:
    """Save a picture. A clear one whose edges are all texture, such as foam, stands a lower `alpha` and is half the size."""
    path = Path(path)
    mode = "RGBA" if image.shape[-1] == 4 else "RGB"
    Image.fromarray((np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8), mode).save(path, quality=quality, alpha_quality=alpha, method=6)
    print(f"{path.name}  {image.shape[1]}x{image.shape[0]}  {path.stat().st_size / 1024:.0f} KB")


# --- from a picture to a drawing ---------------------------------------------


def outlines(field, level: float) -> list[np.ndarray]:
    """The closed lines along which `field` passes `level`, each a list of (x, y) in the field's own pixels."""
    f = np.pad(np.asarray(field, float), 1, constant_values=-1e9)
    tall, wide = f.shape
    over = f >= level
    # A line crosses the side between two neighbours that fall on either side of the level. Sides are numbered: across, then down.
    at, joined = {}, {}

    def side(i, j, down):
        key = (i * wide + j) * 2 + down
        if key not in at:
            a, b = f[i, j], f[i + 1, j] if down else f[i, j + 1]
            k = float(np.clip((level - a) / (b - a), 0.001, 0.999)) if abs(b - a) < 1e8 else 0.5
            at[key] = (j - 0.5 + (0 if down else k), i - 0.5 + (k if down else 0))
        return key

    case = over[:-1, :-1] * 1 + over[:-1, 1:] * 2 + over[1:, 1:] * 4 + over[1:, :-1] * 8
    # Which sides each kind of square joins: top, right, foot, left.
    pairs = {1: "lt", 2: "tr", 3: "lr", 4: "rf", 5: "lt rf", 6: "tf", 7: "lf", 8: "fl", 9: "ft", 10: "tr fl", 11: "fr", 12: "rl", 13: "rt", 14: "tl"}
    for i, j in zip(*np.nonzero((case > 0) & (case < 15))):
        i, j = int(i), int(j)
        sides = {"t": (i, j, 0), "r": (i, j + 1, 1), "f": (i + 1, j, 0), "l": (i, j, 1)}
        for pair in pairs[int(case[i, j])].split():
            a, b = (side(*sides[k]) for k in pair)
            joined.setdefault(a, []).append(b)
            joined.setdefault(b, []).append(a)
    lines, seen = [], set()
    for first in joined:
        if first in seen:
            continue
        line, here = [], first
        while here is not None:
            seen.add(here)
            line.append(at[here])
            here = next((n for n in joined[here] if n not in seen), None)
        if len(line) > 3:
            lines.append(np.array(line) - 0.5)
    return lines


def fewer(line, slack: float) -> np.ndarray:
    """The same closed line with every point left out that lies within `slack` of the line without it."""
    far = int(np.argmax(np.hypot(*(line - line[0]).T)))
    keep = {0, far, len(line)}
    ring = np.vstack([line, line[:1]])
    stack = [(0, far), (far, len(line))]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        way = ring[b] - ring[a]
        gap = ring[a + 1:b] - ring[a]
        away = np.abs(way[0] * gap[:, 1] - way[1] * gap[:, 0]) / max(np.hypot(*way), 1e-9) if np.hypot(*way) > 1e-6 else np.hypot(*gap.T)
        k = int(np.argmax(away))
        if away[k] > slack:
            keep.add(a + 1 + k)
            stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return ring[sorted(keep)[:-1]]


def traced(image, wide: float, at=(0.0, 0.0), levels: int = 24, name: str = "s", soft: float = 0.5, slack: float = 0.07, inks=None) -> str:
    """An RGBA picture as a drawing `wide` units across, its top left corner `at`: one flat shape for each step of tone, the darkest first.

    Its colours are the picture's own, or with `inks`, a dark and a light one, every step between those two.

    It is as sharp on any screen and on paper as the drawing beside it, where a picture that size would not be.
    """
    scale = wide / image.shape[1]
    cover = image[..., 3]
    # Beyond its own edge the thing goes on in the colour it had there, so no shape stops short of the edge.
    near = distance_transform_edt(cover < 0.9, return_distances=False, return_indices=True)
    c = np.stack([gaussian_filter(image[..., k][tuple(near)], soft / scale / 2) for k in range(3)], -1)
    tone = c @ np.array([0.2126, 0.7152, 0.0722])
    inside = cover > 0.5
    steps = np.linspace(*np.quantile(tone[inside], (0.004, 0.996)), levels + 1)[:-1]

    def path(field, level):
        out = []
        for line in outlines(field, level):
            line = fewer((line + 0.5) * scale + np.asarray(at), slack)
            if len(line) > 2 and np.ptp(line[:, 0]) * np.ptp(line[:, 1]) > 0.25:
                out.append("M" + "L".join(f"{x:.1f} {y:.1f}".replace(".0", "") for x, y in line) + "Z")
        return "".join(out)

    def colour(low, high):
        if inks:
            k = float(np.clip(np.searchsorted(steps, low) / (levels - 1), 0, 1))
            return "#" + "".join(f"{int(int(inks[0][i:i + 2], 16) * (1 - k) + int(inks[1][i:i + 2], 16) * k + 0.5):02x}" for i in (1, 3, 5))
        here = inside & (tone >= low) & (tone < high)
        r, g, b = np.clip(c[here].mean(0) if here.any() else c[inside & (tone >= low)].mean(0), 0, 1) * 255 + 0.5
        return f"#{int(r):02x}{int(g):02x}{int(b):02x}"

    edge = path(gaussian_filter(cover, 1.0), 0.5)
    ends = [*steps[1:], 9.0]
    shapes = [f'<path d="{edge}" fill="{colour(-9, ends[0])}" stroke="{colour(-9, ends[0])}" stroke-width="0.6"/>']
    shapes += [f'<path d="{path(tone, low)}" fill="{colour(low, high)}"/>' for low, high in zip(steps[1:], ends[1:])]
    return f'<clipPath id="{name}"><path d="{edge}"/></clipPath><g clip-path="url(#{name})" fill-rule="evenodd">{"".join(shapes)}</g>'


def seen(path: Path, wide: int = 0):
    """A picture already written, as `traced` wants it, made `wide` pixels across if that is asked."""
    image = Image.open(path).convert("RGBA")
    if wide:
        image = image.resize((wide, round(image.height * wide / image.width)), Image.LANCZOS)
    return np.asarray(image) / 255.0


def draw(path: Path, wide: int, tall: int, says: str, body: str) -> None:
    """Write a drawing as an SVG that says what it is."""
    path = Path(path)
    text = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {wide} {tall}" width="{wide}" height="{tall}">\n  <!-- SPDX-License-Identifier: Apache-2.0\n     {says} -->\n  {body}\n</svg>\n'
    path.write_text(text)
    print(f"{path.name}  {wide}x{tall}  {len(text) / 1024:.0f} KB")
