#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design Hundred Watts: the caps, the knobs and the screw of a radio desk (SPEC §25).

Usage:
    python3 tools/render-hundred-watts.py <out dir> [--scale 1] [--samples 400] [--only drawings]

It needs what tools/render_light.py names. Every piece is seen by one flat
camera, tipped the same way, so a cap may stand anywhere on its slot and still
belong to the desk. The pattern's faders are drawn flat, in one ink. Lengths are in
millimetres.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit

from render_light import TAU, Camera, Mesh, Scene, add, dot, draw, expose, hills, lamp, linear, mix, mul, noise, picture, sheet, smooth_normals, step, sub, unit, write

TIP = math.radians(30)  # how far the eye leans back from straight above
PIXELS = 9.0  # to a millimetre, at scale 1

TURNS = {"": 0, "-left": -68, "-right": 54}  # where a knob points, in degrees from straight up

CAPS = {"bone": "#e9e4d6", "red": "#d8391f", "yellow": "#f0b41c", "blue": "#2c5fb8", "ink": "#23262a"}


def swell(low, high, x):
    q = np.clip((x - low) / (high - low), 0, 1)
    return q * q * (3 - 2 * q)


def lower(a, b, k):
    """The lower of two heights, rounded where they meet."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def spaced(half: float, n: int, at: list[tuple[float, float]]):
    """Places from -half to half, closer together near each of `at` (where, how wide)."""
    x = np.linspace(-half, half, 20001)
    weight = 1 + sum(6 * np.exp(-((np.abs(x) - a) / w) ** 2) for a, w in at)
    total = np.cumsum(weight)
    return np.interp(np.linspace(total[0], total[-1], n), total, x)


def cap() -> list[Mesh]:
    """A fader's cap, 13 by 27 mm: two ribbed slopes falling to a smooth dip for a fingertip, and a line across it."""
    wide, long, tall = 6.5, 13.5, 11.5
    x, y = spaced(wide, 420, [(wide - 0.7, 0.8)]), spaced(long, 1500, [(long - 0.7, 0.8)])
    Y, X = np.meshgrid(y, x, indexing="ij")
    corner = 1.6
    q = np.stack([np.abs(X) - wide + corner, np.abs(Y) - long + corner], -1)
    inside = corner - np.hypot(*np.moveaxis(np.maximum(q, 0), -1, 0)) - np.minimum(q.max(-1), 0)
    a = np.abs(Y)
    dip = 4.6 * np.sqrt(np.clip(1 - (a / 6.4) ** 2, 0, 1)) ** 0.8
    top = tall - 0.035 * np.maximum(a - 6.4, 0) ** 2 - dip * swell(7.4, 4.6, a) - 0.22 * (X / wide) ** 2
    # Ribs: a step up toward the ends and a slow fall back, every 1.6 mm.
    phase = np.mod((a - 5.3) / 1.6, 1)
    rib = np.where(phase < 0.78, phase / 0.78, (1 - phase) / 0.22)
    rib = rib * rib * (3 - 2 * rib)
    top += 0.80 * (rib - 0.5) * swell(5.0, 5.7, a) * swell(12.4, 11.9, a) * swell(5.9, 5.3, np.abs(X))
    side = np.maximum(inside, 0) * 9.0
    z = lower(side, top, 2.1)
    z = np.where(inside <= 0, 0, np.maximum(z, 0))
    face = np.stack([X, Y, z], -1)
    whole = sheet(face, np.stack([X, Y], -1), 0)
    whole.t = whole.t[whole.p[whole.t, 2].max(1) > 0]  # the desk round the cap is not the cap
    return [whole]


def knob() -> list[Mesh]:
    """A gain knob: a skirt, a fluted barrel, and a coloured cap with a line to say where it points."""
    n = 1440
    a = np.linspace(0, TAU, n, endpoint=False)
    flute = np.cos(a * 20)
    flute = 0.5 + 0.5 * np.sign(flute) * np.abs(flute) ** 0.55
    profile = [  # out from the middle, up, how deep the flutes are, which part
        (0.02, 10.6, 0), (2.0, 10.62, 0), (3.9, 10.6, 0), (4.35, 10.5, 0), (4.6, 10.2, 0), (4.7, 9.9, 0), (4.72, 9.7, 0),
        (4.80, 9.62, 0), (4.95, 9.62, 0), (5.2, 9.55, .3), (5.45, 9.3, .7), (5.6, 8.9, 1), (5.72, 7.5, 1), (5.9, 4.0, 1), (6.0, 2.2, 1),
        (6.08, 1.9, .6), (6.3, 1.75, 0), (7.0, 1.68, 0), (7.5, 1.55, 0), (7.75, 1.2, 0), (7.8, 0.6, 0), (7.8, 0.0, 0),
    ]
    r, z, deep = (np.array(c, float) for c in zip(*profile))
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(r), np.diff(z)))])
    fine = np.interp(np.linspace(0, len(s) - 1, 420), np.arange(len(s)), s)
    r, z, deep = (np.interp(fine, s, v) for v in (r, z, deep))
    R = r[:, None] - 0.34 * deep[:, None] * (1 - flute)
    grid = np.stack([R * np.cos(a), R * np.sin(a), np.broadcast_to(z[:, None], R.shape)], -1)
    return [sheet(grid, np.stack([np.broadcast_to(r[:, None], R.shape), np.broadcast_to(a, R.shape)], -1), 1, around=True)]


def screw() -> list[Mesh]:
    """A panel screw with a crossed slot, its head proud of the steel by a millimetre."""
    n = 720
    a = np.linspace(0, TAU, n, endpoint=False)
    r = np.linspace(0.001, 3.2, 240)
    x, y = r[:, None] * np.cos(a), r[:, None] * np.sin(a)
    dome = 1.15 * np.sqrt(np.clip(1 - (r / 3.2) ** 4, 0, 1))[:, None] * np.ones(n)
    t = 0.5
    u, v = np.abs(x * math.cos(t) + y * math.sin(t)), np.abs(-x * math.sin(t) + y * math.cos(t))
    arm = np.minimum(np.maximum(u - 0.36, v - 1.75), np.maximum(v - 0.36, u - 1.75))
    dome = dome - 0.85 * swell(0.10, -0.12, arm)
    return [sheet(np.stack([x, y, dome], -1), np.stack([np.broadcast_to(r[:, None], x.shape), np.broadcast_to(a, x.shape)], -1), 2, around=True)]


@njit
def plastic(tex, thing, p, n, along, s, back, eye):
    k = tex[0]
    c = (k[0], k[1], k[2])
    line = (k[3], k[4], k[5])
    q = (p[0] * k[6] - p[1] * k[7], p[0] * k[7] + p[1] * k[6])  # the place on a knob, as if it were not turned
    rough, coat, f0, metal = 0.34, 0.0, 0.045, 0.0
    e = 0.02
    if thing == 2:  # zinc-plated steel
        h = noise(p[0] * 2.0, p[1] * 2.0, 0.0, 5)
        return (0.62, 0.62, 0.60, 0.22 + 0.05 * h, 0.30, 0.6, 1.0, 0.0, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0), n
    # The skin of moulded plastic: a spark-eroded grain, worn smooth where fingers go.
    worn = step(6.5, 2.0, abs(p[1])) if thing == 0 else step(4.8, 3.0, s[0])
    amount = 0.010 * (1 - 0.75 * worn)
    h0 = hills(p[0] * 7, p[1] * 7, p[2] * 7, 3, 2)
    g = ((hills((p[0] + e) * 7, p[1] * 7, p[2] * 7, 3, 2) - h0) / e * amount, (hills(p[0] * 7, (p[1] + e) * 7, p[2] * 7, 3, 2) - h0) / e * amount, (hills(p[0] * 7, p[1] * 7, (p[2] + e) * 7, 3, 2) - h0) / e * amount)
    bent = unit(sub(n, sub(g, mul(n, dot(g, n)))))
    rough = 0.36 - 0.10 * worn + 0.03 * h0
    if thing == 0:
        on = step(0.62, 0.50, abs(p[1])) * step(0.3, 0.6, p[2])
        c = mix(c, line, on)
    else:
        if s[0] > 4.74:
            c = (0.016, 0.017, 0.019)
            on = step(0.50, 0.40, abs(q[0])) * (1.0 if q[1] > 0 else 0.0)
            c = mix(c, (0.8, 0.78, 0.72), on)
        else:
            on = step(0.46, 0.36, abs(q[0])) * step(0.9, 1.1, q[1])
            c = mix(c, line, on)
    return (c[0], c[1], c[2], rough, rough, f0, metal, 0.0, coat, 0.0, 0.2, 0.0, 0.0, 0.0), bent


@njit
def studio(tex, d):
    """A pale ceiling, and a darker room toward the reader."""
    k = 0.12 + 0.50 * max(d[2], 0.0) ** 1.5 + 0.12 * max(d[1], 0.0)
    return (k, k, k * 1.02)


LAMPS = [
    lamp((-90, 120, 130), (0, 0, 4), 70, 70, (13.0, 12.7, 12.2), up=(0, 0, 1), fade=0.3),
    lamp((130, 30, 60), (0, 0, 4), 16, 110, (4.2, 4.6, 5.2), up=(0, 0, 1), fade=0.5),
]


def look(wide: float, tall: float) -> Camera:
    """The one eye everything is seen by, straight ahead but for its lean. The desk lies at height nought."""
    away = np.array([0, -math.sin(TIP), math.cos(TIP)]) * 200
    return Camera(away, (0, 0, 0), wide, up=(0, 1, 0), flat=True)


def piece(meshes, wide: float, tall: float, colour: str, line: str, scale: float, samples: int, exposure=1.0, shade=0.72, turn=0.0):
    k = np.array([*linear(colour), *linear(line), math.cos(math.radians(turn)), math.sin(math.radians(turn))])
    raw = expose(Scene(meshes), LAMPS, plastic, look(wide, tall), int(wide * PIXELS * scale), int(tall * PIXELS * scale), samples, sky=studio, tex=(k,), bounces=5, floor=((0, 0, 1), 0.0))
    return picture(raw, exposure, shade, (0.05, 0.08, 0.09), 0.78, alone=True)


def drawings(out: Path) -> None:
    """The design's pattern: three faders at a cover's top-right corner, printed on the panel in one ink, as a desk's own markings are."""
    for name, ink, says in (
        ("", "#111a19", "Hundred Watts's pattern: three faders at a cover's top-right corner, in the one ink a desk's markings are printed in. They are inside\n     the last 200 px of the 1600 px tile both ways, clear of the title on a slide and on a wide page. Drawn by tools/render-hundred-watts.py."),
        ("-dark", "#f1f7f5", "Hundred Watts's pattern by night: the same three faders in the pale ink."),
    ):
        solid, lines = "", ""
        for x, y in ((1430, 62), (1494, 134), (1558, 40)):
            # The slot, stopping clear of its cap, and the scale beside it, with a longer line at every fourth step
            for a, b in ((-12, y - 40), (y + 40, 190)):
                if b > a:
                    solid += f"M{x - 3} {a}h6V{b - 3}a3 3 0 0 1-6 0Z" if b == 190 else f"M{x - 3} {a}h6V{b}h-6Z"
            lines += "".join(f"M{x - (24 if i % 4 == 2 else 19)} {v}h{14 if i % 4 == 2 else 9}M{x + 10} {v}h{14 if i % 4 == 2 else 9}" for i, v in enumerate(range(8, 190, 12)) if abs(v - y) > 40)
            # The cap from above: its two ribbed ends, and the line across its middle that says where it stands
            solid += f"M{x - 19} {y - 28}a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v56a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6Z"
            solid += "".join(f"M{x - 15} {y + v}h30v2.600h-30Z" for v in (-29, -23.5, -18, -12.5, 10, 15.5, 21, 26.5)) + f"M{x - 19} {y - 1.8}h38v3.600h-38Z"
        draw(out / f"fader-corner{name}.svg", 1600, 1600, says, f'<path d="{solid}" fill="{ink}" fill-rule="evenodd"/><path d="{lines}" stroke="{ink}" stroke-width="1.600"/>')


def main() -> int:
    p = argparse.ArgumentParser(prog="render-hundred-watts.py", description="Render the pictures of the built-in design Hundred Watts.")
    p.add_argument("out", type=Path, help="the folder to write the pictures into")
    p.add_argument("--scale", type=float, default=1.0)
    p.add_argument("--samples", type=int, default=400)
    p.add_argument("--only", choices=["drawings"], help="draw the pattern alone")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.only == "drawings":
        drawings(args.out)
        return 0
    body, dial, head = cap(), knob(), screw()
    for name, colour in CAPS.items():
        line = "#f6f3ea" if name in ("red", "blue", "ink") else "#1d2023"
        write(args.out / f"cap-{name}.webp", piece(body, 30, 42, colour, line, args.scale, args.samples), 88)
        for end, turn in TURNS.items():
            write(args.out / f"knob-{name}{end}.webp", piece(dial, 32, 32, colour, line, args.scale, args.samples, turn=turn), 88)
    write(args.out / "screw.webp", piece(head, 12, 12, "#999999", "#999999", args.scale, args.samples), 88)
    drawings(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
