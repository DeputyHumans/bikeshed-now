#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design Deep Button: wool drawn down by covered buttons, with a name sewn on it (SPEC §25).

Usage:
    python3 tools/render-deep-button.py <out dir> --face <display face .ttf> [--wide 2400] [--samples 256] [--only wide|tall]

It needs what tools/render_light.py names. The padding is a height at every
place: a puff between four buttons, pulled down along the pleats that join
them and deepest where a button is. The camera looks straight down on it, so
the same height, saved beside the picture, tells the design's live piece which
way every thread faces, and it can light a dent the way this script lit the
rest. Lengths are in the distance between two buttons along a row.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, map_coordinates

from render_light import TAU, Camera, Mesh, Scene, expose, film, hills, lamp, linear, mix, mul, noise, sheet, srgb, step, unit, write, add

ROW = 0.62  # from one row of buttons to the next
BUTTON = 0.088
SLOPE = 3.0  # the steepest the live piece's map can say
WOOL, CREAM, BERRY = "#e2492b", "#ffe9d6", "#8c1638"


def padding(x, y, seed: int = 3):
    """How high the cloth stands at each place: puffs, pleats, and the small creases that run out from a button."""
    p, q = (x + y / ROW) / 2, (x - y / ROW) / 2
    u, v = p - np.floor(p), q - np.floor(q)
    # A puff is as full as its stuffing allows: steep by the pleat, nearly flat on top.
    round_ = np.clip(np.sin(math.pi * u) * np.sin(math.pi * v), 0, 1)
    puff = 0.44 * round_ ** 0.46
    # Along a pleat the cloth is drawn down hardest at its two buttons.
    near_u, near_v = np.minimum(u, 1 - u), np.minimum(v, 1 - v)
    along = np.where(near_u < near_v, v, u)
    pleat = -0.10 * (1 - np.sin(math.pi * along) ** 0.8)
    edge = np.exp(-((np.minimum(near_u, near_v) / 0.075) ** 2))
    h = puff + pleat * edge
    # The nearest button, and the creases that leave it.
    a, b = np.round(p), np.round(q)
    dx, dy = x - (a + b), y - (a - b) * ROW
    r, turn = np.hypot(dx, dy), np.arctan2(dy, dx)
    which = np.sin(a * 12.9898 + b * 78.233 + seed) * 43758.5453
    lean = (which - np.floor(which)) * TAU
    crease = 0.5 + 0.5 * np.cos(7 * turn + lean + 1.3 * np.sin(2 * turn + lean))
    h -= 0.055 * crease ** 3 * np.exp(-((r - 0.21) / 0.12) ** 2)
    h -= 0.10 * np.exp(-((r / 0.12) ** 2))
    h -= 0.34 * np.exp(-((r / 0.105) ** 6))
    return h, r, (a, b)


def lettering(face: Path, lines, wide: int, tall: int, size: float, middle, leading: float):
    """How much of each place is under a letter, from 0 to 1, drawn at the picture's own size."""
    font = ImageFont.truetype(str(face), round(size))
    sheet_ = Image.new("L", (wide, tall), 0)
    draw = ImageDraw.Draw(sheet_)
    for i, line in enumerate(lines):
        draw.text((middle[0], middle[1] + (i - (len(lines) - 1) / 2) * leading), line, font=font, fill=255, anchor="mm")
    return np.asarray(sheet_, float) / 255


def dome(x0, y0, z0, n: int = 48, thing: int = 1) -> Mesh:
    """A button covered in the same cloth: a low dome whose edge turns under."""
    a = np.linspace(0, 1, n)[:, None] * math.pi * 0.62
    t = np.linspace(0, TAU, 96, endpoint=False)[None, :]
    r = BUTTON * np.sin(a) / math.sin(math.pi / 2)
    grid = np.stack([x0 + r * np.cos(t), y0 + r * np.sin(t), np.broadcast_to(z0 + BUTTON * 0.62 * np.cos(a), np.broadcast_shapes(a.shape, t.shape))], -1)
    return sheet(grid, np.stack([grid[..., 0], grid[..., 1]], -1), thing, around=True)


@njit
def cloth(tex, thing, p, n, along, s, back, eye):
    ink, colours = tex
    tall, wide = ink.shape
    x, y = p[0], p[1]
    i = min(max(int((s[1]) * tall), 0), tall - 1)
    j = min(max(int((s[0]) * wide), 0), wide - 1)
    k = ink[i, j] if thing == 0 else 0.0
    # Boiled wool: a felted nap, matted in little curls, with stray fibres standing off it.
    curl = hills(x * 62, y * 62, p[2] * 62, 5, 3)
    fibre = noise(x * 520 + 6 * curl, y * 190, p[2] * 200, 9) * 0.5 + noise(x * 210, y * 560 + 6 * curl, p[2] * 200, 11) * 0.5
    dye = 0 if thing == 0 else 2
    wool = (colours[dye, 0], colours[dye, 1], colours[dye, 2])
    thread = (colours[1, 0], colours[1, 1], colours[1, 2])
    c = mul(wool, 1 + 0.16 * curl + 0.20 * fibre)
    # The letters are chain-stitched in thick cream yarn, row upon row.
    row = math.sin((x * 0.35 + y) * TAU * 54)
    twist = noise(x * 260, y * 90, 0.0, 15)
    c = mix(c, mul(thread, 0.93 + 0.07 * row + 0.06 * twist), k)
    e = 1.7 * (1 - k) + 0.6 * k
    gx = noise(x * 150 + 31, y * 150, p[2] * 90, 21) + 0.7 * noise(x * 430, y * 430, 3.0, 23)
    gy = noise(x * 150, y * 150 + 57, p[2] * 90, 25) + 0.7 * noise(x * 430, y * 430, 7.0, 27)
    bent = unit(add(n, (0.13 * e * gx, 0.13 * e * gy + 0.30 * k * math.cos((x * 0.35 + y) * TAU * 54), 0.0)))
    return (c[0], c[1], c[2], 0.75, 0.75, 0.025, 0.0, 0.0, 0.0, 0.55 * (1 - 0.5 * k), 0.3, 0.0, 0.0, 0.0), bent


@njit
def room(tex, d):
    k = 0.26 + 0.20 * max(d[1], 0.0) + 0.14 * max(d[2], 0.0)
    return (k * 1.02, k * 0.99, k * 0.97)


SHAPES = {
    "wide": dict(rows=2400, ratio=0.5, span=4.5, lines=["Deep Button"], size=0.152, leading=0.0, lift=0.5),
    "tall": dict(rows=1200, ratio=1.42, span=2.3, lines=["Deep", "Button"], size=0.250, leading=ROW / 2.3, lift=0.0),
}


def main() -> int:
    a = argparse.ArgumentParser(prog="render-deep-button.py", description="Render the pictures of the built-in design Deep Button.")
    a.add_argument("out", type=Path)
    a.add_argument("--face", type=Path, required=True, help="the display face, as its upstream file")
    a.add_argument("--wide", type=int, default=2400)
    a.add_argument("--samples", type=int, default=256)
    a.add_argument("--only", choices=list(SHAPES))
    args = a.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for name, k in SHAPES.items():
        if args.only and args.only != name:
            continue
        wide = round(args.wide * k["rows"] / 2400)
        tall = round(wide * k["ratio"])
        span, high = k["span"], k["span"] * k["ratio"]
        # The net is a little larger than the picture, so nothing ends inside it.
        m = 1.06
        cols, rows = round(wide * 0.75 * m), round(tall * 0.75 * m)
        x, y = np.meshgrid(np.linspace(-m * span / 2, m * span / 2, cols), np.linspace(m * high / 2, -m * high / 2, rows))
        h, r, _ = padding(x, y)
        ink = lettering(args.face, k["lines"], wide, tall, wide * k["size"], (wide / 2, tall / 2 - k["lift"] * ROW / span * wide), wide * k["leading"])
        # The name was sewn on before the cloth was drawn down, so a pleat swallows a little of it and a puff spreads it.
        grid = m * span / (cols - 1)
        down, across = np.gradient(gaussian_filter(h, 0.05 / grid), grid)
        u, v = (x + 0.038 * across) / span + 0.5, 0.5 - (y - 0.038 * down) / high
        soft = gaussian_filter(ink, wide / 2400 * 3.2)
        raised = map_coordinates(soft, [np.clip(v, 0, 1) * (tall - 1), np.clip(u, 0, 1) * (wide - 1)], order=1)
        h = h + 0.028 * step_(0.15, 0.85, raised)
        meshes = [sheet(np.stack([x, y, h], -1), np.stack([u, v], -1), 0)]
        for i in range(-12, 13):
            for j in range(-12, 13):
                bx, by = i + j, (i - j) * ROW
                if abs(bx) < span * 0.6 and abs(by) < high * 0.6 + 0.2:
                    meshes.append(dome(bx, by, -0.075))
        lamps = [
            lamp((-4.2, 4.6, 4.0), (0, 0, 0), 2.6, 2.6, (23.0, 22.2, 21.0), fade=0.3),
            lamp((5.0, -1.0, 3.6), (0, 0, 0), 2.0, 4.0, (2.6, 2.7, 3.1), fade=0.5),
        ]
        tex = (ink, np.array([linear(WOOL), linear(CREAM), linear(BERRY)]))
        raw = expose(Scene(meshes), lamps, cloth, Camera((0, 0, 9), (0, 0, 0), span, flat=True), wide, tall, args.samples, sky=room, tex=tex, bounces=6)
        write(args.out / f"wool-{name}.webp", srgb(film(raw[..., :3], 1.0, 0.74)), 84)
        write(args.out / f"wool-{name}-lie.webp", lie(h, r, grid, m, wide // 2, tall // 2), 90)
    return 0


def lie(h, r, grid, m, wide: int, tall: int):
    """How the cloth lies, for the live piece: its slope across and down, each 0.5 when flat, and how full it is."""
    even = gaussian_filter(h, 0.012 / grid)
    down, across = np.gradient(even, grid)
    # Under a button the cloth falls away steeply, but what is seen there is the button, which lies level.
    level = step_(BUTTON * 0.92, BUTTON * 1.12, r)
    down, across = down * level, across * level
    rows, cols = h.shape
    i = ((np.arange(tall) + 0.5) / tall / m + (1 - 1 / m) / 2) * rows - 0.5
    j = ((np.arange(wide) + 0.5) / wide / m + (1 - 1 / m) / 2) * cols - 0.5
    at = np.meshgrid(i, j, indexing="ij")
    full = np.clip((even + 0.25) / 0.7, 0, 1)
    return np.stack([map_coordinates(c, at, order=1) for c in (across / SLOPE / 2 + 0.5, down / SLOPE / 2 + 0.5, full)], -1)


def step_(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


if __name__ == "__main__":
    raise SystemExit(main())
