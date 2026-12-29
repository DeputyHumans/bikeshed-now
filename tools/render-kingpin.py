#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the floor of the built-in design Kingpin: varnished maple boards running to the edge of the pit (SPEC §25).

Usage:
    python3 tools/render-kingpin.py <out dir> [--wide 2400] [--samples 400]

It needs what tools/render_light.py names. The pins and the ball are drawn by
the design's own live piece, components/lane/lane.js, and stand on this floor,
so the eye and what the picture takes in are the same figures here and there.
Above the pit's edge the picture is clear, and the page's own colour is the
wall. Lengths are in metres.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit

from render_light import Camera, Mesh, Scene, add, expose, film, lamp, linear, mix, mul, noise, srgb, step, unit, write

WALL = "#7fcfae"
EYE, SEEN, PIT = (0.0, 0.30, 1.2), (-0.916, -0.335, 1.2, 0.57375), -1.26
BOARD = 0.0265  # one strip of maple


@njit
def maple(tex, thing, p, n, along, s, back, eye):
    """Strips of maple, each from its own tree, laid end to end in long lengths under a hard clear varnish."""
    i = math.floor(p[0] / BOARD)
    length = 1.9
    shift = 0.5 + 0.5 * noise(i * 7.31, 0.0, 0.0, 41)
    j = math.floor(p[2] / length + shift * 5)
    who, tint = noise(i * 3.17, j * 5.71, 0.0, 42), noise(i * 1.93, j * 9.37, 0.0, 43)
    x, z = p[0] / BOARD - i, p[2]
    # The grain: long lines that wander, closer together toward one side of the strip, and short flecks across them.
    bend = 0.35 * noise(z * 1.7, i * 4.1, j * 2.3, 44) + 0.10 * noise(z * 7.0, i * 4.1, j * 2.3, 45)
    rings = math.sin((x + bend) * (5.0 + 3.0 * tint) * 2.2 + who * 9)
    fine = noise(p[0] * 2600, z * 14, j * 1.7, 46)
    fleck = max(0.0, noise(p[0] * 900, z * 160, j * 3.1, 47) - 0.45)
    c = mix((0.86, 0.46, 0.195), (0.72, 0.325, 0.122), 0.5 + 0.5 * who)
    c = mul(c, 1 + 0.10 * tint + 0.055 * rings + 0.045 * fine - 0.22 * fleck)
    # A hair of dark between two strips, and where two lengths meet.
    edge = min(x, 1 - x) * BOARD
    end = abs((p[2] / length + shift * 5) - round(p[2] / length + shift * 5)) * length
    c = mul(c, 1 - 0.50 * step(0.00055, 0.00012, edge) - 0.45 * step(0.0012, 0.0003, end))
    # The varnish is not quite flat: each strip cups a little, and the whole floor has a slow swell.
    cup = (x - 0.5) * 0.0045
    lean = (cup + 0.0016 * noise(p[0] * 3, z * 2.0, 0.0, 48), 0.0, 0.0022 * noise(p[0] * 6, z * 3.0, 0.0, 49))
    return (c[0], c[1], c[2], 0.5, 0.5, 0.0, 0.0, 0.0, 0.30, 0.0, 0.05, 0.0, 0.0, 0.0), unit(add(n, lean))


@njit
def hall(tex, d):
    """The bright wall behind the pit, brightest low down, and the dim hall behind the reader."""
    wall = tex[0]
    k = step(0.35, -0.45, d[2]) * (1 - 0.45 * step(0.15, 0.9, d[1]))
    return (0.085 + (wall[0] - 0.085) * k, 0.10 + (wall[1] - 0.10) * k, 0.095 + (wall[2] - 0.095) * k)


def main() -> int:
    a = argparse.ArgumentParser(prog="render-kingpin.py", description="Render the floor of the built-in design Kingpin.")
    a.add_argument("out", type=Path)
    a.add_argument("--wide", type=int, default=2400)
    a.add_argument("--samples", type=int, default=400)
    args = a.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    left, foot, across, tall = SEEN
    eye = Camera(EYE, (0, EYE[1], 0), 1.0)
    # The eye looks level down the lane, and the picture is the part of its view that `SEEN` names.
    eye.f, eye.r, eye.d = np.array([left + across / 2, foot + tall / 2, -1.0]), np.array([across / 2, 0, 0]), np.array([0, -across / 2, 0])
    floor = Mesh([[-6, 0, PIT], [6, 0, PIT], [6, 0, 3], [-6, 0, 3]], [[0, 2, 1], [0, 3, 2]], [[0, 1.0, 0]] * 4, [[0, 0]] * 4, 0)
    lamps = [
        lamp((-1.35, 2.1, 0.9), (-1.35, 0, 0.9), 0.84, 3.4, (7.2, 7.0, 6.6), up=(0, 0, 1), fade=0.12),
        lamp((1.55, 2.1, 0.4), (1.55, 0, 0.4), 0.32, 3.2, (4.6, 4.8, 5.0), up=(0, 0, 1), fade=0.2),
    ]
    raw = expose(Scene([floor]), lamps, maple, eye, args.wide, round(args.wide * tall / across), args.samples, sky=hall, tex=(np.array(linear(WALL)),), bounces=3)
    cover = np.clip(raw[..., 3:4], 0, 1)
    picture = np.concatenate([srgb(film(raw[..., :3] / np.maximum(cover, 1e-5))), cover], -1)
    write(args.out / "floor.webp", picture, 82)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
