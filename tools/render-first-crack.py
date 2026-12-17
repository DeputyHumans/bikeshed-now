#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design First Crack: coffee beans from raw to black (SPEC §25).

Usage:
    python3 tools/render-first-crack.py <out dir> [--size 600] [--samples 400] [--drawings]

It needs what tools/render_light.py names. Each bean is grown from the same
shape: two lobes that fold into a seam, swelling and opening as it roasts. Its
colour, its wrinkles and its oil follow how far it has been taken. The pattern is
one of them engraved in a single ink.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

from render_light import Camera, Mesh, Scene, dot, draw, expose, fewer, hills, lamp, linear, mix, mul, noise, outlines, picture, seen, sheet, step, sub, unit, write

# How far each bean is taken: its name, colour, the pale skin left in its seam and how much of it, oil, wrinkles, size,
# how it lies, and how far the first crack has split it.
ROASTS = [
    # name        bean       seam       skin  oil   folds  size  turn  lean   split
    ("raw",       "#a5b18a", "#cfcdb0", 0.35, 0.00, 0.15, 0.83, 78, 0.10, 0.0),
    ("yellow",    "#cfae68", "#f6e6bd", 0.60, 0.00, 0.55, 0.86, 96, -0.22, 0.0),
    ("cinnamon",  "#a96a35", "#fbdda8", 1.00, 0.00, 1.00, 0.90, 70, 0.20, 1.0),
    ("light",     "#7f4824", "#f3ca93", 1.00, 0.00, 0.85, 0.95, 101, -0.12, 0.35),
    ("city",      "#5c3019", "#e3b47c", 0.95, 0.06, 0.60, 0.98, 84, 0.24, 0.25),
    ("full-city", "#3f2013", "#b5865f", 0.70, 0.22, 0.45, 1.00, 73, -0.20, 0.2),
    ("dark",      "#291511", "#5c3c2c", 0.35, 0.62, 0.30, 1.02, 98, 0.14, 0.2),
    ("black",     "#170d0c", "#2c1a16", 0.10, 1.00, 0.22, 1.03, 80, -0.16, 0.2),
]


def bean(seed: int, opened: float, skin: float, split: float) -> list[Mesh]:
    """A bean lying on its back, its seam to the eye: the face in two lobes, and the round back under them."""
    draw = np.random.default_rng(seed)
    bow, wave, fat = draw.uniform(0.05, 0.09), draw.uniform(-0.05, 0.05), draw.uniform(0.70, 0.76)
    rows, half = 560, 260
    a = np.linspace(-math.pi / 2, math.pi / 2, rows)
    x = np.sin(a)
    wide = fat * np.cos(a) ** 0.86 * (1 + 0.05 * x)  # one end a little broader
    seam = (bow * np.sin(x * 2.9) + wave * x) * np.cos(a) ** 0.5
    # Columns lie closest together at the seam.
    v = np.linspace(0, 1, half) ** 1.9
    v = np.concatenate([-v[::-1], v[1:]])
    side, t = np.sign(v), np.abs(v)
    y = seam[:, None] + (side * wide[:, None] - seam[:, None]) * t
    t = np.broadcast_to(t, y.shape)
    ends = np.cos(a)[:, None] ** 0.7
    # Each lobe rolls over into the seam and down to the rim, highest a little nearer the seam.
    lobe = np.clip(1 - np.abs(2 * t ** 0.72 - 1) ** 2.35, 0, 1) ** 0.62
    # Where it has split, the seam gapes, with torn edges; where the skin is still in it, it is shallow enough to see.
    torn = np.array([noise(q * 9, side_, 0.0, seed) + 0.5 * noise(q * 31, side_, 0.0, seed + 2) for side_ in (-3.0, 3.0) for q in x]).reshape(2, rows)
    torn = np.where(side < 0, torn[0][:, None], torn[1][:, None])
    gape = split * np.exp(-((x - 0.34) / 0.30) ** 2)[:, None]
    gap = (0.034 + 0.050 * opened + 0.016 * skin) * (1 + 2.6 * gape * (1 + 0.6 * torn)) * (1 + 0.16 * torn)
    cleft = np.exp(-(t / gap) ** 2.6) * (0.075 + 0.07 * opened - (0.045 + 0.035 * opened) * skin + 0.02 * gape) + np.exp(-(t / 0.2) ** 1.4) * 0.035
    high = ends * (0.02 + 0.33 * lobe) - cleft * np.cos(a)[:, None] ** 0.4
    rim = np.clip((1 - t) / 0.05, 0, 1)
    high = high * np.sqrt(1 - (1 - rim) ** 2)
    face = np.stack([np.broadcast_to(x[:, None], y.shape), y, high], -1)
    places = np.stack([np.broadcast_to(x[:, None], y.shape), v * np.ones_like(y)], -1)
    back = np.sqrt(np.clip(1 - t ** 2.3, 0, 1)) * ends * 0.47
    under = np.stack([face[..., 0], y, -back], -1)[:, ::-1]
    return [sheet(face, places, 0), sheet(under, places[:, ::-1], 1)]


@njit
def skin(tex, thing, p, n, along, s, back, eye):
    k = tex[0]
    colour, seam, oil, folds, seed, chaff = (k[0], k[1], k[2]), (k[3], k[4], k[5]), k[6], k[7], int(k[8]), k[9]
    # Wrinkles run with the bean from end to end, over broad, shallow hills: long soft furrows, and finer ones between.
    def relief(q):
        w = 0.09 * hills(q[0] * 2.4, q[1] * 3.4, q[2] * 3, seed, 2)
        bowed = q[1] + 0.10 * q[0] * q[0] * q[1] + 0.02 * noise(q[0] * 2.0, q[1] * 2.5, 0.0, seed + 3)
        a = noise(q[0] * 1.5, bowed * 15, q[2] * 12, seed + 5)
        b = noise(q[0] * 2.3, bowed * 34, q[2] * 28, seed + 9)
        here = 0.25 + 0.75 * step(-0.4, 0.5, noise(q[0] * 1.8, q[1] * 3, q[2] * 3, seed + 13))
        furrow = 0.0160 * a * abs(a) + 0.0078 * b
        grain = hills(q[0] * 48, q[1] * 64, q[2] * 64, seed + 11, 3) * 0.0026
        return 0.16 * w + folds * here * furrow + grain * (1 - 0.7 * oil)
    e = 0.0025
    h = relief(p)
    g = ((relief((p[0] + e, p[1], p[2])) - h) / e, (relief((p[0], p[1] + e, p[2])) - h) / e, (relief((p[0], p[1], p[2] + e)) - h) / e)
    bent = unit(sub(n, sub(g, mul(n, dot(g, n)))))
    # Tone: darker in the folds and at the tips, lighter where the chaff has come away.
    tone = 1 + 0.20 * hills(p[0] * 3, p[1] * 3, p[2] * 3, seed + 21, 3) + 0.12 * hills(p[0] * 17, p[1] * 24, p[2] * 20, seed + 23, 3)
    tone *= 1 + 12 * min(h - 0.16 * 0.09 * hills(p[0] * 2.4, p[1] * 3.4, p[2] * 3, seed, 2), 0.004) * folds
    tone *= 1 - 0.22 * step(0.75, 1.0, abs(p[0]))
    c = mul(colour, min(max(tone, 0.25), 1.6))
    rough, f0, coat = 0.46, 0.04, 0.0
    if thing == 0:
        t = abs(s[1])
        ragged = k[10] * (1 + 2.2 * k[11] * math.exp(-((p[0] - 0.34) / 0.30) ** 2)) * (1 + 0.25 * noise(p[0] * 7, 0.0, 0.5, seed + 31) + 0.22 * noise(p[0] * 34, 0.0, 0.5, seed + 33))
        paper = step(ragged * 1.5, ragged * 0.55, t) * step(1.0, 0.86, abs(s[0])) * chaff
        paper *= 0.72 + 0.28 * step(-0.5, 0.5, noise(p[0] * 26, p[1] * 60, 0.0, seed + 35))
        c = mix(c, mul(seam, 0.8 + 0.35 * noise(p[0] * 70, p[1] * 160, 0.0, seed + 37)), paper)
        rough = rough + 0.2 * paper
    # Oil shows as a few small beads first, then wets the whole bean. It has no edge: an edge reads as mould.
    bead = step(0.60, 0.95, 0.5 + 0.5 * noise(p[0] * 24, p[1] * 24, p[2] * 24, seed + 43))
    wet = min(oil * (1.0 + 0.35 * hills(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2, seed + 41, 2)) + 0.35 * bead * step(0.02, 0.3, oil), 1.0)
    coat = 0.95 * wet
    rough = rough - 0.12 * wet
    return (c[0], c[1], c[2], rough, rough * 0.8, f0, 0.0, 0.0, coat, 0.0, 0.09 + 0.10 * noise(p[0] * 8, p[1] * 8, p[2] * 8, seed + 47) ** 2, 0.0, 0.0, 0.0), bent


@njit
def room(tex, d):
    up = 0.5 - 0.5 * d[1]
    k = 0.07 + 0.11 * max(d[2], 0.0) + 0.20 * up * up
    return (k * 0.98, k, k * 1.03)


LAMPS = [
    lamp((-3.2, 3.4, 2.9), (0, 0, 0), 2.2, 2.2, (15.5, 14.8, 13.6), fade=0.2),
    lamp((4.2, -1.2, 1.5), (0, 0, 0), 1.0, 4.2, (2.6, 3.0, 3.6), fade=0.4),
    lamp((-0.2, 0.9, 7.5), (0, 0, 0), 2.6, 1.3, (3.4, 3.4, 3.4), fade=0.5),
]


def portrait(index: int, size: int, samples: int):
    name, colour, seam, skin_left, oil, folds, scale, turn, lean, split = ROASTS[index]
    opened = index / (len(ROASTS) - 1)
    meshes = bean(31 + index, opened ** 0.8, skin_left, split)
    a, b, c = math.radians(turn), lean, 0.16 * (-1) ** index
    flat = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    roll = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    nod = np.array([[1, 0, 0], [0, math.cos(c), -math.sin(c)], [0, math.sin(c), math.cos(c)]])
    # The lamps stay where they are and the skin keeps to the bean, so the eye and the lamps are what turn.
    m = roll @ nod @ flat * scale
    back = np.linalg.inv(m)
    k = np.array([*linear(colour), *linear(seam), oil, folds, 100 + 7 * index, skin_left, 0.034 + 0.050 * opened ** 0.8 + 0.016 * skin_left, split])
    lamps = [np.array([*(back @ q[0:3]), *(back @ q[3:6]), *(back @ q[6:9]), *_unit(m.T @ q[9:12]), *q[12:15], q[15] / scale ** 2, q[16]]) for q in LAMPS]
    e = back @ np.array([0, 0, 9.0])
    camera = Camera(e, (0, 0, 0), 3.2 / scale, up=back @ np.array([0, 1.0, 0]))
    raw = expose(Scene(meshes), lamps, skin, camera, size, size, samples, sky=room, tex=(k,), bounces=4, floor=(_unit(m.T @ np.array([0, 0, 1.0])), -0.40))
    return name, raw


def engraved(image, wide: float, at, ink: str, light: bool = False, pitch: float = 3.4, lean: float = -0.5) -> str:
    """A bean as an engraver cuts one: lines that bow over its back, each as thick as the bean is dark there, or as light if the ink is the pale one."""
    k = wide / image.shape[1]
    body = image[..., 3] > 0.97
    near = distance_transform_edt(~body, return_distances=False, return_indices=True)
    tone = gaussian_filter((image[..., :3] @ np.array([0.2126, 0.7152, 0.0722]))[tuple(near)], 0.4 / k)
    # What is near a place counts for more than how the whole bean is lit, so the seam reads.
    tone = np.log(np.maximum(tone, 1e-3))
    tone = 0.45 * tone + (tone - gaussian_filter(tone, 26))
    low, high = np.quantile(tone[body], (0.02, 0.985))
    much = np.clip((tone - low) / (high - low), 0, 1)
    much = 0.10 + 0.76 * much ** 1.5 if light else 0.10 + 0.84 * (1 - much) ** 1.15
    deep = distance_transform_edt(body)
    # Nothing is cut beside the seam, so it reads at any size.
    down, seam = seam_of(tone, body)
    rows = np.clip(np.arange(body.shape[0]), down[0], down[-1])
    aside = np.abs(np.arange(body.shape[1])[None] - np.interp(rows, down, seam)[:, None])
    full = np.interp(rows, [down[0], (down[0] + down[-1]) / 2, down[-1]], [0.45, 1, 0.45])[:, None]
    much = much * np.clip((aside * k - 6.2 * full) / 1.2, 0, 1)
    back = gaussian_filter(np.sqrt(np.clip(1 - (1 - deep / deep.max()) ** 2, 0, 1)), 6)
    edge = gaussian_filter(body.astype(float), 1.0)
    c, s, size = math.cos(lean), math.sin(lean), image.shape[0]

    def path(points):
        return "M" + "L".join(f"{x + at[0]:.1f} {y + at[1]:.1f}".replace(".0", "") for x, y in points) + "Z"

    cuts, count = [], int(size * 1.5 * k / pitch) // 2
    for line in range(-count, count + 1):
        u = np.arange(-0.75 * size, 0.75 * size, 1.2 / k)
        v = np.full_like(u, line * pitch / k)
        for _ in range(3):
            v = (line - 2.9 * map_coordinates(back, [size / 2 + u * s + v * c, size / 2 + u * c - v * s], order=1)) * pitch / k
        x, y = size / 2 + u * c - v * s, size / 2 + u * s + v * c
        half = pitch / 2 * map_coordinates(much, [y, x], order=1, mode="nearest") * np.clip((map_coordinates(edge, [y, x], order=1) - 0.35) / 0.4, 0, 1)
        on = half > 0.04
        for run in np.split(np.arange(len(u)), np.nonzero(np.diff(on.astype(int)))[0] + 1):
            if on[run[0]] and len(run) > 3:
                px, py, h = x[run] * k, y[run] * k, half[run]
                cuts.append(path(fewer(np.vstack([np.stack([px + s * h, py - c * h], -1), np.stack([px - s * h, py + c * h], -1)[::-1]]), 0.06)))
    rim = "".join(path(fewer((line + 0.5) * k, 0.1)) for line in outlines(edge, 0.5))
    # The seam itself: one line down the middle of the band left clear, thickest where the bean is.
    thick = 1.9 * np.sin(np.linspace(0, math.pi, len(down))) ** 0.5
    line = np.stack([seam * k, down * k], -1)
    cuts.append(path(fewer(np.vstack([line - np.stack([thick, 0 * thick], -1), (line + np.stack([thick, 0 * thick], -1))[::-1]]), 0.06)))
    return f'<path d="{"".join(cuts)}" fill="{ink}"/><path d="{rim}" fill="none" stroke="{ink}" stroke-width="1.400"/>'


def seam_of(tone, body):
    """Where the dark line of the seam runs: for each row of the bean, how far across."""
    dark = tone - gaussian_filter(tone, 5)
    down = np.nonzero(body.sum(1) > 0.25 * body.sum(1).max())[0]
    ends = [np.nonzero(body[y])[0][[0, -1]] for y in down]
    across = np.array([a + (b - a) // 5 + np.argmin(dark[y, a + (b - a) // 5:b - (b - a) // 5]) for y, (a, b) in zip(down, ends)], float)
    kept = np.ones(len(down), bool)
    for _ in range(6):
        curve = np.polynomial.Polynomial.fit(down[kept], across[kept], 5)
        off = np.abs(curve(down) - across)
        kept = off < max(3.0, 2 * np.median(off[kept]))
    whole = np.nonzero(body.any(1))[0]
    return whole, curve(np.clip(whole, down[0], down[-1])) + (whole - np.clip(whole, down[0], down[-1])) * curve.deriv()(np.clip(whole, down[0], down[-1]))


def drawings(out: Path) -> None:
    """The design's pattern, from the light roast in `out`: its seam runs clear from end to end."""
    bean_ = seen(out / "bean-light.webp")
    says = "First Crack's pattern: one bean, engraved in the enamel's own dark ink, whole, in a cover's top-right corner, inside the last 208 px\n     of the 1600 px tile both ways, clear of the title on a slide and on a wide page. Cut from the design's picture by tools/render-first-crack.py."
    draw(out / "bean-corner.svg", 1600, 1600, says, engraved(bean_, 290, (1353, -44), "#04202c"))
    draw(out / "bean-corner-dark.svg", 1600, 1600, "First Crack's pattern by night: the same bean in the pale ink, its lines thick where it is lit.", engraved(bean_, 290, (1353, -44), "#e6eff2", light=True))


def _unit(v):
    return v / np.linalg.norm(v)


def main() -> int:
    p = argparse.ArgumentParser(prog="render-first-crack.py", description="Render the pictures of the built-in design First Crack.")
    p.add_argument("out", type=Path, help="the folder to write the pictures into")
    p.add_argument("--size", type=int, default=600)
    p.add_argument("--samples", type=int, default=400)
    p.add_argument("--only", type=int, nargs="*")
    p.add_argument("--drawings", action="store_true", help="only engrave the pattern, from the pictures already there")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.drawings:
        drawings(args.out)
        return 0
    for index in args.only if args.only is not None else range(len(ROASTS)):
        name, raw = portrait(index, args.size, args.samples)
        write(args.out / f"bean-{name}.webp", picture(raw, 1.0, 0.62, (0.02, 0.07, 0.10), alone=True), 84)
    if args.only is None:
        drawings(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
