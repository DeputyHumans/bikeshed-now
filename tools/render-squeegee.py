#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design Squeegee: a soaped window, and the brass tool that clears it (SPEC §25).

Usage:
    python3 tools/render-squeegee.py <out dir> [--wide 2000] [--samples 400]

It needs what tools/render_light.py names. The window is drawn as layers of clear
picture, so the sky behind it is the page's own colour: a film of soapy water
that ran, foam with every cell of it, and drops that bend what is
behind them. Plain suds and running water are the menu's first two coats, with
the mop that puts the one on and the drips the other ends in. The tool and the
doorknob are traced, and the corner pattern is a drawing of the same foam.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit, prange
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, zoom
from scipy.spatial import cKDTree

from render_light import TAU, Camera, Mesh, Scene, dot, draw, expose, hills, lamp, linear, mix, mul, noise, picture, scatter, sheet, step, sub, unit, write

# The window, in the cover's own pixels: 1280 by 612. The clean pass runs along this line, this tall.
SIZE = (1280, 612)
PASS = [(-60, 300), (200, 338), (480, 342), (760, 312), (1010, 262), (1290, 196)]
BLADE = 336  # how long the rubber is
STOP = 0.790  # where along the pass the tool has got to


def smooth(low, high, x):
    q = np.clip((x - low) / (high - low), 0, 1)
    return q * q * (3 - 2 * q)


def wave(shape, size, seed, octaves=4):
    """Soft hills, about -1 to 1."""
    draw = np.random.default_rng(seed)
    out, weight = np.zeros(shape), 0.0
    for k in range(octaves):
        cell = size / 2 ** k
        grid = draw.standard_normal((int(shape[0] / cell) + 5, int(shape[1] / cell) + 5))
        y = np.arange(shape[0]) / cell + 1.5
        x = np.arange(shape[1]) / cell + 1.5
        out += map_coordinates(grid, np.meshgrid(y, x, indexing="ij"), order=3, mode="nearest") / 2 ** k
        weight += 1 / 2 ** k
    return out / weight * 1.5


def line():
    """The pass as a fine line: places, and the way it is going."""
    k = np.array(PASS, float)
    t = np.linspace(0, len(k) - 1, 2401)
    c = CubicSpline(np.arange(len(k)), k)
    p, d = c(t), c(t, 1)
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    return p, d / np.linalg.norm(d, axis=1)[:, None], run


def cleared(shape, scale):
    """For every pixel: how far it is from the middle of the pass, and how far along."""
    p, d, run = line()
    end = int(np.searchsorted(run, STOP * run[-1]))
    y, x = np.meshgrid(np.arange(shape[0]) / scale, np.arange(shape[1]) / scale, indexing="ij")
    small = 4
    ys, xs = y[::small, ::small], x[::small, ::small]
    best, off, along = np.full(ys.shape, 1e9), np.zeros(ys.shape), np.zeros(ys.shape)
    for i in range(0, len(p), 6):
        dx, dy = xs - p[i, 0], ys - p[i, 1]
        e = dx * dx + dy * dy
        hit = e < best
        best = np.where(hit, e, best)
        off = np.where(hit, -dx * d[i, 1] + dy * d[i, 0], off)
        along = np.where(hit, run[i] + dx * d[i, 0] + dy * d[i, 1], along)
    grow = lambda a: zoom(a, (shape[0] / a.shape[0], shape[1] / a.shape[1]), order=1)
    return grow(off), grow(along) - run[end], p[end], d[end]


def foam(deep, scale, draw):
    """Foam as it is: cells packed wall to wall, small and white where it lies thick, wide and clear where it thins."""
    shape = deep.shape
    radius = np.clip(7.0 - 6.7 * smooth(0.12, 0.92, deep), 1.35, None)  # a cell's size, in the cover's pixels
    many = 520000
    cy, cx = draw.uniform(0, shape[0], many), draw.uniform(0, shape[1], many)
    r = radius[cy.astype(int), cx.astype(int)] * draw.uniform(0.6, 1.5, many)
    keep = draw.uniform(0, 1, many) < np.prod(shape) / many / (math.pi * (r * scale) ** 2) * 0.9
    spots = np.stack([cy[keep], cx[keep]], -1)
    y, x = np.meshgrid(np.arange(shape[0]) + 0.5, np.arange(shape[1]) + 0.5, indexing="ij")
    at = np.stack([y.ravel(), x.ravel()], -1)
    for _ in range(3):  # each cell settles toward its own middle, so they come out round
        who = cKDTree(spots).query(at, workers=4)[1]
        n = np.maximum(np.bincount(who, minlength=len(spots)), 1)
        middle = np.stack([np.bincount(who, at[:, k], len(spots)) / n for k in (0, 1)], -1)
        spots = np.where((np.bincount(who, minlength=len(spots)) > 0)[:, None], spots + 0.8 * (middle - spots), spots)
    d, who = cKDTree(spots).query(at, k=2, workers=4)
    a, b = spots[who[:, 0]], spots[who[:, 1]]
    wall = (np.sum((at - (a + b) / 2) * (a - b), axis=1) / np.maximum(np.linalg.norm(a - b, axis=1), 1e-6)).reshape(shape) / scale
    size = np.maximum(wall + d[:, 0].reshape(shape) / scale, 0.5)  # how far the wall is from the middle, this way
    dy, dx = ((at - a) / scale).T.reshape(2, *shape) / size
    own = draw.uniform(0, 1, (len(spots), 3))[who[:, 0]].reshape(*shape, 3)
    # Water gathers where three walls meet, so a bubble is round inside however straight its walls are
    far, near = d[:, 0] / scale, np.full(len(spots), np.inf)
    edge = wall.ravel() < 0.75
    np.minimum.at(near, who[edge, 0], far[edge])
    corner_ = smooth(0.98, 1.34, (far / np.maximum(near[who[:, 0]], 0.5)).reshape(shape))
    return wall, size, dx, dy, own, corner_


def over(bottom, top):
    """Lay one clear picture on another."""
    a, b = top[..., 3:4], bottom[..., 3:4]
    c = a + b * (1 - a)
    return np.concatenate([(top[..., :3] * a + bottom[..., :3] * b * (1 - a)) / np.maximum(c, 1e-6), c], -1)


def window(wide: int, seed: int = 11, size=SIZE, washed: bool = True):
    scale = wide / size[0]
    shape = (round(size[1] * scale), wide)
    draw = np.random.default_rng(seed)
    off, along, stop, way = cleared(shape, scale) if washed else (np.full(shape, 1e4), np.full(shape, 1e4), None, None)
    half = BLADE / 2
    ragged = wave(shape, 60 * scale, 3) * 1.6 + wave(shape, 9 * scale, 4) * 0.8
    inside = np.minimum(half - np.abs(off) + ragged, -along + 6)
    clean = smooth(-1.2, 1.6, inside)
    y, x = np.meshgrid(np.arange(shape[0]) / scale, np.arange(shape[1]) / scale, indexing="ij")

    # The mop went over it in wide arcs, and left the suds in bands along them.
    sweep, lumps = wave(shape, 300 * scale, 5, 3), wave(shape, 90 * scale, 6, 4)
    out_, turn = np.hypot(x - 520, y - 1180) + 26 * sweep, np.arctan2(x - 520, 1180 - y)
    band = np.random.default_rng(seed + 1)
    strokes = np.zeros(shape)
    for size, long, weight in ((64, 0.55, 1.0), (27, 0.40, 0.75), (11, 0.28, 0.5), (5, 0.2, 0.28)):
        grid = band.standard_normal((int(1500 / size) + 6, int(4 / long) + 6))
        strokes += weight * map_coordinates(grid, [out_ / size + 1, (turn + 2) / long + 1], order=3, mode="reflect")
    strokes /= strokes.std()
    pushed = np.exp(-np.clip(-inside, 0, None) / 11) * (0.8 + 0.5 * wave(shape, 46 * scale, 7, 3))
    deep = 0.66 + 0.15 * sweep + 0.19 * strokes + 0.17 * lumps + 0.55 * pushed
    if not washed:  # suds for a panel: fresh, so nothing has run bare yet
        deep = 0.30 + 0.62 * np.logaddexp(0, 5 * (deep - 0.28)) / 5 * 1.5
    lay = np.clip(deep, 0, 1.25)
    deep = np.clip(deep, 0, 1.4) * (1 - clean)

    # Under the foam, a film of soapy water: milky, and thin enough to split the light.
    phase = (1.3 * sweep + 0.8 * lumps + y / 260 + 0.22 * strokes) * TAU
    tints = np.stack([np.cos(phase), np.cos(phase - 2.1), np.cos(phase + 2.1)], -1)
    veil = (0.20 + 0.40 * smooth(0.15, 0.8, deep)) * (1 - clean)
    out = np.concatenate([np.clip(np.array([0.93, 0.97, 1.0]) + 0.10 * tints, 0, 1), veil[..., None]], -1)

    wall, size, dx, dy, own, corner_ = foam(deep, scale, draw)
    q = np.clip(1 - wall / size, 0, 1)  # 0 in the middle of a cell, 1 at its wall
    thick = smooth(0.34, 0.86, deep + 0.05 * (own[..., 0] - 0.5))
    wide_ = smooth(1.6, 4.5, size)
    skin = 0.10 + 0.14 * own[..., 1]
    line_ = np.maximum(np.exp(-(wall / (0.42 + 0.10 * size)) ** 2), 0.85 * corner_ * wide_)
    glint = np.exp(-((dx + 0.44) ** 2 + (dy + 0.46) ** 2) / 0.030) * wide_
    inner = np.exp(-((dx - 0.42) ** 2 + (dy - 0.44) ** 2) / 0.10) * wide_
    cover = thick * 0.93 + (1 - thick) * np.clip(skin + 0.62 * line_ + 0.9 * glint + 0.30 * inner, 0, 1)
    cover *= smooth(0.10, 0.26, deep) * (1 - clean)
    # Light comes from the upper left, on the heaps and on every cell.
    heap = gaussian_filter(lay, 4.5 * scale) * 13 + gaussian_filter(1 - clean, 2.2 * scale) * 1.6
    gy, gx = np.gradient(heap, 1 / scale)
    lit = np.clip((0.5 * gx + 0.62 * gy + 0.9) / (0.9 * np.sqrt(1 + 0.6 * (gx * gx + gy * gy))), 0.3, 1.1)
    cell = -(dx * 0.5 + dy * 0.62) * q * (0.10 + 0.10 * wide_) + (own[..., 2] - 0.5) * 0.06 - 0.10 * np.exp(-(wall / 0.5) ** 2) * thick
    tone = np.clip(0.965 + 0.34 * (lit - 1) + cell, 0, 1.1)[..., None]
    hue = (own[..., 0] + 0.6 * q * q + 0.3 * dy)[..., None] * TAU + np.array([0, -2.1, 2.1])
    colour = np.array([0.0, 0.0, 0.0]) + tone * np.array([1.0, 1.0, 1.0]) - (1 - tone) * np.array([0.75, 0.22, -0.45]) + 0.06 * np.cos(hue) * (wide_ * (1 - 0.6 * thick))[..., None]
    colour = colour + (1 - colour) * np.clip(1.2 * glint + 0.35 * inner, 0, 1)[..., None]
    out = over(out, np.concatenate([np.clip(colour, 0, 1), np.clip(cover, 0, 1)[..., None]], -1))

    # Drops left on the glass, above all along the edge of the pass: each a small lens.
    spots = []
    for _ in range(5200 if washed else 0):
        cx, cy = draw.uniform(0, SIZE[0]), draw.uniform(0, SIZE[1])
        j, i = min(int(cy * scale), shape[0] - 1), min(int(cx * scale), shape[1] - 1)
        e = inside[j, i]
        like = 0.022 if e > 12 else (0.55 if e > 0 else 0.0)
        if along[j, i] < -4 and e > 0 and draw.uniform() < like:
            spots.append((cx, cy, (0.9 + 2.2 * draw.uniform() ** 3) if e > 12 else (0.8 + 2.6 * draw.uniform() ** 2)))
    return np.clip(drops(out, np.array(spots) * scale) if spots else out, 0, 1)


def wet(tall, body, scale, back, deep=0.5, shine=0.95):
    """Water on a window, seen from inside: clear where it is flat, and where it slopes the sky comes through it upside down."""
    gy, gx = np.gradient(tall, 1 / scale)
    n = np.sqrt(1 + gx * gx + gy * gy)
    k = smooth(-0.62, 0.66, -(0.62 * gx + 0.78 * gy) / n)[..., None]  # dark at its upper left, bright at its lower right
    steep = np.clip(np.hypot(gx, gy) / n, 0, 1)
    through = np.array([0.05, 0.24, 0.58]) * (1 - k) + np.array([0.90, 0.97, 1.0]) * k
    a = (body * np.clip(1.08 * steep ** 1.5, 0, 0.92))[..., None]
    shade = gaussian_filter(body, 2.4 * scale)
    shade = (0.26 * np.clip(np.roll(shade, (round(3.0 * scale), round(2.4 * scale)), (0, 1)) - deep * body, 0, 1))[..., None]
    out = back * (1 - shade) + np.array([0.04, 0.16, 0.42]) * shade
    out = out * (1 - a) + through * a
    light = np.clip((-0.50 * gx - 0.56 * gy + 0.66) / n, 0, 1)
    glint = (smooth(0.955, 0.995, light) * body * smooth(0.18, 0.4, steep))[..., None]
    return np.clip(out + (1 - out) * shine * glint, 0, 1)


def dome(q2, w):
    """A drop's height where it is `sqrt(q2)` of the way out, for one `w` wide: part of a ball, so its edge is a slope and not a cliff."""
    return w * (np.sqrt(np.clip(1.55 - q2, 0.55, None)) - math.sqrt(0.55)) * 1.15


def water(wide: int, size, seed: int = 4):
    """Water on a pane a moment after the mop: beads that sit, and drops grown heavy enough to run, each with what it left behind it."""
    scale = wide / size[0]
    shape = (round(size[1] * scale), wide)
    y, x = np.meshgrid((np.arange(shape[0]) + 0.5) / scale, (np.arange(shape[1]) + 0.5) / scale, indexing="ij")
    draw = np.random.default_rng(seed)
    tall, dry = np.zeros(shape), np.zeros(shape)
    down = y[:, 0]
    columns = np.arange(10, size[0], 25.0)
    runs = [(at + draw.uniform(-7, 7), foot) for at in columns for foot in np.arange(draw.uniform(-40, 240), size[1] + 260, draw.uniform(260, 420))]
    for at, foot in runs:
        w, long = draw.uniform(2.6, 6.4), draw.uniform(90, 330)
        steps = np.cumsum(np.concatenate([[0], draw.normal(0, 3.4, 14) * (draw.uniform(0, 1, 14) < 0.5)]))
        path = np.interp(down, foot - long + np.linspace(0, long, 15), at + steps)[:, None]
        path = gaussian_filter1d(path, 3.5 * scale, axis=0)
        up = np.clip((foot - down) / long, 0, 1)[:, None]  # 0 at the drop, 1 where its trail ends
        beaded = gaussian_filter1d(draw.standard_normal(shape[0]), 7.0 * scale)
        beaded = (beaded / beaded.std())[:, None]
        r = w * (0.78 * (1 - up) ** 1.2 + 0.22) * (1 + 0.22 * beaded) * np.sqrt(smooth(-0.9, 1.1, beaded + 3.0 * (1 - up) ** 1.6))
        r = np.clip(r, 0.3, w * 1.02)
        on = (y < foot + w) & (y > foot - long) & (r > 0.45)
        q2 = ((x - path) / r) ** 2 + (np.clip(y - foot, 0, None) / w) ** 2
        tall = np.maximum(tall, dome(q2, r) * (q2 < 1) * on)
        end = float(np.interp(foot, down, path[:, 0]))
        q2 = ((x - end) / (w * 1.12)) ** 2 + ((y - foot) / (w * np.where(y < foot, 3.4, 1.35))) ** 2
        tall = np.maximum(tall, dome(q2, w * 1.12) * (q2 < 1))
        dry = np.maximum(dry, np.exp(-((x - path) / (w * 1.9)) ** 4) * (y < foot) * (y > foot - long))
    for _ in range(9000):  # beads, where nothing has just run
        cx, cy, r = draw.uniform(0, size[0]), draw.uniform(0, size[1]), 0.7 + 3.9 * draw.uniform() ** 5
        j, i = min(int(cy * scale), shape[0] - 1), min(int(cx * scale), shape[1] - 1)
        far = int((r * 1.3 + 2) * scale)
        box = np.s_[max(j - far, 0):j + far, max(i - far, 0):i + far]
        if dry[j, i] > 0.3 or tall[box].any():
            continue
        q2 = ((x[box] - cx) / r) ** 2 + ((y[box] - cy) / (r * 1.14)) ** 2
        tall[box] = np.maximum(tall[box], dome(q2, r) * (q2 < 1))
    body = smooth(0.0, 0.35, tall)
    sky = (0.5 + 0.5 * wave(shape, 190 * scale, seed + 2, 2))[..., None]
    back = np.array(FILM) / 255 * (0.97 + 0.06 * sky)
    return wet(gaussian_filter(tall, 0.8 * scale), gaussian_filter(body, 0.5 * scale), scale, back, 0.5, 0.8)


FILM = (0x5B, 0x9B, 0xE6)  # the sky through a sheet of water


def fringe(wide: int, size=(480, 64), seed: int = 8):
    """The foot of a sheet of water: it has run farther in some places than in others. It repeats from left to right."""
    scale = wide / size[0]
    shape = (round(size[1] * scale), wide)
    y, x = np.meshgrid((np.arange(shape[0]) + 0.5) / scale, (np.arange(shape[1]) + 0.5) / scale, indexing="ij")
    draw = np.random.default_rng(seed)
    a = x[0] / size[0] * TAU
    edge = 8 + sum(h * np.sin(k * a + draw.uniform(0, TAU)) for k, h in ((1, 2.4), (2, 1.8), (3, 1.2)))
    # Where it has got away: the edge sags toward the place, then a neck, and the drop that pulls it. No two are alike.
    runs = [(64, 4.4, 45, 30), (149, 2.9, 27, 19), (203, 3.5, 37, 24), (331, 4.8, 42, 34), (428, 3.0, 30, 21)]
    for at, w, foot, wide_ in runs:
        d = (x[0] - at + size[0] / 2) % size[0] - size[0] / 2
        edge = edge + 0.27 * foot / (1 + (d / (0.5 * wide_)) ** 2)
    inside = edge[None, :] - y
    for at, w, foot, _ in runs:
        d = (x - at + size[0] / 2) % size[0] - size[0] / 2
        lie = float(np.interp(at % size[0], x[0], edge))
        up = np.clip((foot - y) / max(foot - lie, 1), 0, 1)
        neck = w * (0.52 + 0.34 * (1 - up) ** 2 + 1.5 * up ** 5)
        inside = np.logaddexp(inside / 1.6, np.where(y < foot, neck - np.abs(d), -9) / 1.6) * 1.6  # run together, with no corner between
        inside = np.maximum(inside, (1 - np.sqrt((d / w) ** 2 + ((y - foot) / (w * np.where(y < foot, 2.6, 1.25))) ** 2)) * w)
    lap = lambda m, s: gaussian_filter(m, s, mode=("nearest", "wrap"))
    mask = lap((inside > 0).astype(float), 0.45 * scale)
    heap = lap((inside > 0).astype(float), 2.4 * scale)
    tall = 4.4 * np.sqrt(np.clip(heap * 2 - 1, 0, 1)) * (inside > -1)
    colour = wet(lap(tall, 0.5 * scale), np.ones(shape), scale, np.broadcast_to(np.array(FILM) / 255, (*shape, 3)), 1.0, 0.34)
    shade = np.clip(np.roll(lap((inside > 0).astype(float), 2.6 * scale), (round(3 * scale), round(1.6 * scale)), (0, 1)) - mask, 0, 1) * 0.42
    return over(np.concatenate([np.broadcast_to(np.array([0.03, 0.14, 0.34]), (*shape, 3)), shade[..., None]], -1), np.concatenate([colour, mask[..., None]], -1))


def mop(wide: int, size=(480, 52), seed: int = 9):
    """The sleeve of a window washer's mop, wet through, with suds along the top of it. It repeats from left to right."""
    scale = wide / size[0]
    shape = (round(size[1] * scale), wide)
    y, x = np.meshgrid((np.arange(shape[0]) + 0.5) / scale, (np.arange(shape[1]) + 0.5) / scale, indexing="ij")
    draw = np.random.default_rng(seed)
    lap = lambda m, s: gaussian_filter(m, s, mode=("nearest", "wrap"))
    soft = lambda s: (lambda m: m / m.std())(lap(draw.standard_normal(shape), s))
    middle, r = 21.0, 18.0
    # Loops of wet yarn, each lying down and a little to one side
    tufts = np.stack([draw.uniform(0, size[0], 5200), draw.uniform(0, size[1], 5200)], -1)
    around = np.concatenate([tufts + (k * size[0], 0) for k in (-1, 0, 1)])
    lean = lap(draw.standard_normal(shape), 14 * scale)
    lean = lean / lean.std() * 1.6
    d, who = cKDTree(around * (1, 0.42)).query(np.stack([(x + lean).ravel(), (y * 0.42).ravel()], -1), k=2, workers=3)
    ridge = (1 - np.clip(d[:, 0] / np.maximum(d[:, 1], 1e-6), 0, 1)).reshape(shape)
    own = draw.uniform(0, 1, len(tufts))[who[:, 0] % len(tufts)].reshape(shape)
    ragged = 1.2 * soft(1.1 * scale) + 1.0 * (own - 0.5) * 3
    q = (y - middle) / r
    mask = smooth(-0.5, 0.7, r - np.abs(y - middle) + ragged * 0.8)
    round_ = np.sqrt(np.clip(1 - np.clip(q, -1, 1) ** 2, 0, 1))
    light = np.clip(0.46 + 0.60 * (round_ * 0.72 - q * 0.52) + 0.30 * (ridge - 0.42) + 0.10 * (own - 0.5), 0.34, 1.06)[..., None]
    band = smooth(1.5, 0.2, np.abs(np.abs(y + lean * 0.4 - middle - 1) - 6.5))[..., None]  # two blue threads woven round it
    yarn = np.array([0.98, 0.99, 1.0]) * (1 - 0.72 * band) + np.array([0.13, 0.38, 0.80]) * 0.72 * band
    colour = np.clip(yarn * light + (1 - light) * np.array([0.20, 0.34, 0.58]), 0, 1)
    shade = np.clip(np.roll(lap(mask, 3.4 * scale), round(6 * scale), 0), 0, 1) * (1 - mask) * 0.46 * (y > middle)
    return over(np.concatenate([np.broadcast_to(np.array([0.03, 0.14, 0.34]), (*shape, 3)), shade[..., None]], -1), np.concatenate([colour, mask[..., None]], -1))


@njit
def drops(image, spots):
    out = image.copy()
    for n in range(len(spots)):
        cx, cy, r = spots[n]
        for y in range(max(int(cy - 2 * r), 0), min(int(cy + 2.4 * r) + 1, image.shape[0])):
            for x in range(max(int(cx - 2 * r), 0), min(int(cx + 2.4 * r) + 1, image.shape[1])):
                dx, dy = (x + 0.5 - cx) / r, (y + 0.5 - cy) / (r * 1.12)
                q = math.sqrt(dx * dx + dy * dy)
                # Its shadow falls down and to the right.
                sx, sy = dx - 0.35, dy - 0.42
                s = 0.34 * math.exp(-(sx * sx + sy * sy) * 1.5)
                edge = min(max((1 - q) * r + 0.5, 0.0), 1.0)
                # Sky upside down: dark at the top of the drop, bright at its foot.
                k = step(-0.9, 0.95, dy * 0.8 + dx * 0.6)
                ring = q ** 6
                c = (0.10 + 0.78 * k, 0.30 + 0.66 * k, 0.62 + 0.38 * k)
                a = (0.26 + 0.44 * ring + 0.30 * k) * edge
                g = math.exp(-((dx + 0.38) ** 2 + (dy + 0.42) ** 2) / 0.05) * edge
                a = min(a + g, 1.0)
                for m in range(3):
                    v = c[m] + (1.0 - c[m]) * min(g * 1.4, 1.0)
                    dark = (0.04, 0.16, 0.40)[m]
                    b = out[y, x, 3]
                    s2 = s * (1 - edge)
                    b2 = b + s2 * (1 - b)
                    base = (out[y, x, m] * b * (1 - s2 * 0.5) + dark * s2 * (1 - b)) / max(b2, 1e-6)
                    t = a + b2 * (1 - a)
                    out[y, x, m] = (v * a + base * b2 * (1 - a)) / max(t, 1e-6)
                b = out[y, x, 3]
                s2 = s * (1 - edge)
                b2 = b + s2 * (1 - b)
                out[y, x, 3] = a + b2 * (1 - a)
    return out


# --- the tool ----------------------------------------------------------------


def bar(profile, y0, y1, thing, rows=60, close=True):
    """A shape in x and z, drawn out along y, with flat ends."""
    q = np.asarray(profile, float)
    ys = np.linspace(y0, y1, rows)
    grid = np.stack([np.broadcast_to(q[:, 0], (rows, len(q))), np.broadcast_to(ys[:, None], (rows, len(q))), np.broadcast_to(q[:, 1], (rows, len(q)))], -1)
    side = sheet(grid, np.stack([grid[..., 1], np.broadcast_to(np.arange(len(q)), (rows, len(q)))], -1), thing, around=close)
    middle = q.mean(0)
    caps = []
    for y in (y0, y1):
        ring = np.stack([middle + (q - middle) * k for k in (0.001, 0.5, 1.0)])
        g = np.stack([ring[..., 0], np.full(ring.shape[:2], y), ring[..., 1]], -1)
        caps.append(sheet(g, np.zeros((*g.shape[:2], 2)), thing, around=True))
    return [side, *caps]


def rounded(x0, x1, z0, z1, r, n=14):
    out = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for a in np.radians(np.linspace(a0, a0 + 90, n)):
            out.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return out


def lathe(profile, thing, n=360, fine=8):
    """A shape turned about the x axis."""
    q = np.array(profile, float)
    k = np.linspace(0, len(q) - 1, (len(q) - 1) * fine + 1)
    x, r = np.interp(k, np.arange(len(q)), q[:, 0]), np.interp(k, np.arange(len(q)), q[:, 1])
    x, r = gaussian_filter1d(x, fine * 0.22, mode="nearest"), gaussian_filter1d(r, fine * 0.22, mode="nearest")
    a = np.linspace(0, TAU, n, endpoint=False)
    grid = np.stack([np.broadcast_to(x[:, None], (len(x), n)), r[:, None] * np.cos(a), r[:, None] * np.sin(a)], -1)
    return sheet(grid, np.stack([np.broadcast_to(x[:, None], (len(x), n)), np.broadcast_to(a * 1.4, (len(x), n))], -1), thing, around=True)


def tool():
    """A brass squeegee 25 cm wide, in centimetres: rubber to the left, the handle to the right and up off the glass."""
    meshes = []
    meshes += bar([(-1.05, 0.02), (0.6, 0.35), (0.6, 0.62), (-1.0, 0.16)], -12.5, 12.5, 1)  # the rubber, its edge on the glass
    meshes += bar(rounded(-0.12, 1.55, 0.18, 1.12, 0.26), -12.2, 12.2, 0)  # the folded channel
    meshes += bar(rounded(0.28, 1.20, 1.0, 1.24, 0.11), -12.2, 12.2, 0)  # its lip
    lean = math.radians(27)
    m = np.array([[math.cos(lean), 0, -math.sin(lean)], [0, 1, 0], [math.sin(lean), 0, math.cos(lean)]])
    yoke = [(0, 0.02), (0, 0.9), (0.2, 1.02), (1.5, 1.02), (1.9, 0.92), (2.1, 0.80), (2.7, 0.80), (2.9, 1.0), (3.1, 1.04), (3.3, 1.0)]
    grip = [(3.3, 1.0), (3.5, 0.92), (4.2, 0.95)]
    for k in range(15):  # grooves for wet hands
        a = 4.4 + 0.62 * k
        r = 1.0 + 0.22 * math.sin(math.pi * (k + 1) / 16)
        grip += [(a, r), (a + 0.12, r + 0.05), (a + 0.34, r + 0.05), (a + 0.46, r), (a + 0.50, r - 0.10), (a + 0.58, r - 0.10)]
    grip += [(13.9, 1.0), (14.3, 1.12), (14.9, 1.12), (15.2, 0.9), (15.3, 0.4), (15.3, 0.01)]
    meshes.append(lathe(yoke + grip, 0).moved(m, (1.0, 0, 0.95)))
    # The clip that holds the channel: a block with two screws.
    block = bar(rounded(0.0, 2.1, 0.25, 1.75, 0.3), -1.9, 1.9, 0)
    meshes += block
    for y in (-1.25, 1.25):
        a = np.linspace(0, TAU, 160, endpoint=False)
        r = np.linspace(0.001, 0.42, 40)
        x, yy = r[:, None] * np.cos(a), r[:, None] * np.sin(a)
        z = 0.20 * np.sqrt(np.clip(1 - (r / 0.42) ** 4, 0, 1))[:, None] - 0.13 * smooth(0.07, 0.045, np.abs(x * 0.8 + yy * 0.6))
        meshes.append(sheet(np.stack([x + 0.75, yy + y, z + 1.74], -1), np.zeros((*x.shape, 2)), 2, around=True))
    return meshes


@njit
def metal(tex, thing, p, n, along, s, back, eye):
    if thing == 1:  # black rubber, wet along its edge
        wet = step(0.0, 0.8, abs(p[0]))
        return (0.020, 0.021, 0.024, 0.45, 0.45, 0.045, 0.0, 0.0, 0.7 * wet, 0.0, 0.08, 0.0, 0.0, 0.0), n
    if thing == 2:
        return (0.80, 0.80, 0.78, 0.18, 0.18, 0.6, 1.0, 0.0, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0), n
    # Brass that has been used: brushed the long way, a little browner where hands do not reach.
    brush = noise(p[0] * 40, p[1] * 0.8, p[2] * 40, 5)
    dull = 0.5 + 0.5 * hills(p[0] * 0.9, p[1] * 0.7, p[2] * 0.9, 9, 4)
    bent = unit((n[0] + 0.010 * brush, n[1], n[2] + 0.010 * noise(p[0] * 40, p[1] * 0.8, p[2] * 40, 6)))
    c = mix((0.98, 0.69, 0.27), (0.80, 0.47, 0.15), 0.5 * step(0.45, 0.8, dull))
    r = 0.12 + 0.07 * step(0.4, 0.8, dull)
    return (c[0], c[1], c[2], r, r * 1.3, 0.5, 1.0, 0.0, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0), bent


@njit
def morning(tex, d):
    """The street behind the washer: sky above, pale, and a darker ground below."""
    up = d[1]
    k = step(-0.15, 0.25, up)
    low, high = (0.09, 0.09, 0.10), (0.74, 0.80, 0.90)
    return mix(low, high, k)


def squeegee(px: float, samples: int, turned: bool = False):
    """The tool seen from straight ahead, `px` pixels to a centimetre. Turned round, it points left and the light stays where it was."""
    lamps = [
        lamp((-26, 34, 34), (0, 0, 0), 22, 22, (17, 16, 14.5), fade=0.2),
        lamp((40, 8, 14), (0, 0, 0), 5, 50, (6, 6.6, 7.6), fade=0.4),
        lamp((0, -40, 18), (0, 0, 0), 40, 6, (2.4, 2.3, 2.2), fade=0.4),
    ]
    wide, tall = 20.0, 30.0
    way = -1 if turned else 1
    meshes = [m.moved(np.diag([-1.0, -1.0, 1.0]), (0, 0, 0)) for m in tool()] if turned else tool()
    eye = Camera((way * (wide / 2 - 2.5), 0, 200), (way * (wide / 2 - 2.5), 0, 0), wide, flat=True)
    raw = expose(Scene(meshes), lamps, metal, eye, round(wide * px), round(tall * px), samples, sky=morning, bounces=5, floor=((0, 0, 1), 0.0))
    return picture(raw, 1.0, 0.42, (0.03, 0.14, 0.34), 0.74)


def doorknob(px: float, samples: int):
    """A round brass doorknob on its rose, from straight ahead, for the door hanger to hang on."""
    # A ball, its poles to the left and right where nobody sees them, and the door cuts off the back of it.
    ball = [(-2.62 * math.cos(a), 2.62 * math.sin(a)) for a in np.radians(np.linspace(0.1, 179.9, 60))]
    lamps = [
        lamp((-17, 24, 46), (0, 0, 2), 18, 18, (22, 20.5, 18.5), fade=0.2),
        lamp((40, 8, 14), (0, 0, 3), 5, 50, (6, 6.6, 7.6), fade=0.4),
    ]
    eye = Camera((0.9, -1.2, 200), (0.9, -1.2, 0), 9.0, flat=True)
    raw = expose(Scene([lathe(ball, 0).moved(np.eye(3), (0, 0, 1.5))]), lamps, metal, eye, round(9 * px), round(9 * px), samples, sky=morning, bounces=5, floor=((0, 0, 1), 0.0))
    return picture(raw, 1.0, 0.42, (0.03, 0.14, 0.34), 0.74)


# --- the drawings ------------------------------------------------------------


def corner(out: Path) -> None:
    """The design's pattern: suds in a cover's top-right corner, and one clean pass with the rubber still on the glass."""
    edge, draw_ = 1600.0, np.random.default_rng(12)
    a, b = np.array([1372.0, 172.0]), np.array([1526.0, 84.0])  # the pass: from here to where the rubber is
    way = (b - a) / np.linalg.norm(b - a)
    side = np.array([-way[1], way[0]])
    found = np.zeros((0, 3))
    for biggest, tries in ((21, 500), (14, 2500), (9, 9000), (5.5, 30000)):  # large bubbles first, and small ones in what is left
        for _ in range(tries):
            m = np.array([draw_.uniform(1394, 1626), draw_.uniform(-22, 206)])
            far = math.hypot(edge - m[0], m[1]) + 9 * math.sin(m[0] * 0.06) + 8 * math.sin(m[1] * 0.08 + 1)
            along, off = float((m - b) @ way), abs(float((m - b) @ side))
            clear = max(along - 4, off - 46) if along < 30 else 99.0
            room = min(biggest, 188 - far + 4, clear, m[0] - 1394, 206 - m[1])
            if len(found):
                room = min(room, float((np.hypot(found[:, 0] - m[0], found[:, 1] - m[1]) - found[:, 2]).min()) + 0.6)
            if room > max(biggest * 0.62, 3.4) and (room < 15 or far > 84):
                found = np.vstack([found, (*m, room)])
    ring = lambda x, y, r: f"M{x:.1f} {y - r:.1f}a{r:.1f} {r:.1f} 0 1 0 .01 0Z"
    heap = "".join(ring(*v) for v in found if v[2] <= 7.5)
    wide_ = [v for v in found if v[2] > 7.5]
    clear_ = "".join(ring(x, y, r - 1.2) for x, y, r in wide_)
    shine = "".join(f"M{x - 0.62 * r:.1f} {y - 0.06 * r:.1f}A{0.62 * r:.1f} {0.62 * r:.1f} 0 0 1 {x - 0.06 * r:.1f} {y - 0.62 * r:.1f}" for x, y, r in wide_)
    bar = lambda k, l, w: "M" + "L".join(f"{p[0]:.1f} {p[1]:.1f}" for p in (b + way * k + side * l, b + way * (k + w) + side * l, b + way * (k + w) - side * l, b + way * k - side * l)) + "Z"
    spot = lambda k, l: "{:.1f} {:.1f}".format(*(b + way * k + side * l))
    neck = "M" + "L".join(spot(*p) for p in ((15, 11), (15, -11), (27, -5), (27, 5))) + "Z"
    rings = "".join(f"M{spot(k, 8)}L{spot(k, -8)}" for k in (40, 47, 54, 61))
    for name, foam_, ink, says in (
        ("", "#ffffff", "#05224a", "Squeegee's pattern: suds in a cover's top-right corner, and one clean pass through them with the rubber still on the glass. It is inside\n     the last 208 px of the 1600 px tile both ways, clear of the title on a slide and on a wide page. Drawn by tools/render-squeegee.py."),
        ("-dark", "#c9d8f7", "#071531", "Squeegee's pattern by night: the same suds with the light behind them gone."),
    ):
        body = f'<path d="{heap}" fill="{foam_}" fill-opacity="0.92"/><path d="{clear_}" fill="{foam_}" fill-opacity="0.3" stroke="{foam_}" stroke-width="2.4"/><path d="{shine}" fill="none" stroke="{foam_}" stroke-width="3" stroke-linecap="round"/>'
        body += f'<path d="{bar(-2, 47, 4)}{bar(4, 45, 11)}{neck}" fill="{ink}"/><path d="M{spot(32, 0)}L{spot(66, 0)}" stroke="{ink}" stroke-width="14" stroke-linecap="round"/><path d="{rings}" stroke="{foam_}" stroke-width="1.8"/>'
        draw(out / f"suds-corner{name}.svg", 1600, 1600, says, body)


def main() -> int:
    p = argparse.ArgumentParser(prog="render-squeegee.py", description="Render the pictures of the built-in design Squeegee.")
    p.add_argument("out", type=Path, help="the folder to write the pictures into")
    p.add_argument("--wide", type=int, default=2000)
    p.add_argument("--samples", type=int, default=400)
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    write(args.out / "suds.webp", window(args.wide), 74, alpha=60)
    plain = window(1440, 23, (960, 640), washed=False)
    write(args.out / "foam.webp", plain[..., :3] * plain[..., 3:] + np.array([0x7A, 0xB7, 0xFA]) / 255 * (1 - plain[..., 3:]), 68)
    write(args.out / "water.webp", water(960, (480, 640)), 78)
    write(args.out / "fringe.webp", fringe(960), 84)
    write(args.out / "mop.webp", mop(960), 84)
    write(args.out / "tool.webp", squeegee(BLADE / 25 * args.wide / SIZE[0], args.samples), 86)
    write(args.out / "tool-left.webp", squeegee(13.75, args.samples, turned=True), 86)
    write(args.out / "doorknob.webp", doorknob(200 / 3, args.samples), 86)
    corner(args.out)
    p0, d, run = line()
    end = int(np.searchsorted(run, STOP * run[-1]))
    print(f"the tool stands at {p0[end].round(1)} turned {math.degrees(math.atan2(d[end, 1], d[end, 0])):.2f} degrees")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
