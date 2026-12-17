#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Make the pictures of the built-in design Run-Out: a clear orange record, low along its grooves and from above, and the drawings of the divider it stands behind (SPEC §25).

Usage:
    python3 tools/render-run-out.py <out dir> [--only record|side|drawings] [--wide 2400] [--scale 1.0] [--samples 400]

It writes record.webp, side.webp and two drawings: divider-corner.svg, the
pattern in a cover's corner, and side-in-line.svg, the ornament under a title.

It needs what tools/render_light.py names. Lengths are in centimetres. A groove
is far finer than a pixel, so it is told to the light as a grain: smooth along
the groove and rough across it, which is what draws the bright wedge that turns
with the record. Loud passages cut wider grooves, and the silence between songs
leaves a smoother band. The vinyl is clear, and where no groove breaks it up,
at the rim, between the songs and in the run-out, the page under the low
picture shows through. Seen from above the record has no such bands, because
the page draws them where its own songs end.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit

from render_light import TAU, Camera, Mesh, Scene, add, dot, draw, expose, hills, lamp, linear, mix, mul, noise, picture, sheet, step, sub, unit, write

RADIUS, LABEL, THICK = 15.1, 5.0, 0.13
# Where each song ends, from the outside in: five songs, then the run-out.
ENDS = [14.55, 12.62, 11.10, 9.62, 8.30, 6.95]
# What the picture from above shows, in centimetres from the hole: left, right, foot and top; and its pixels to a centimetre.
SIDE = (-9.0, 0.0, 4.2, 15.2)
FINE = 130


def record(under: bool = True) -> list[Mesh]:
    """The record as one turned sheet. From above, the strip of its underside would show through as one more band, so it is left off."""
    n = 2880
    a = np.linspace(0, TAU, n, endpoint=False)
    profile = [  # out from the hole, up
        (0.36, 0.0), (0.36, THICK - 0.02), (0.38, THICK), (3.0, THICK), (LABEL, THICK), (LABEL + 0.02, THICK - 0.004), (LABEL + 0.6, THICK - 0.004),
        (6.5, THICK - 0.012), (10.0, THICK - 0.012), (14.45, THICK - 0.012), (14.62, THICK), (14.95, THICK + 0.012), (15.04, THICK + 0.004), (RADIUS, THICK / 2), (15.04, 0.0), (14.0, 0.0),
    ]
    r, z = (np.array(c, float) for c in zip(*(profile if under else profile[:-1])))
    fine = np.linspace(0, len(r) - 1, (len(r) - 1) * 14 + 1)
    r, z = np.interp(fine, np.arange(len(r)), r), np.interp(fine, np.arange(len(z)), z)
    warp = 0.012 * np.sin(2 * a + 0.8) * (r[:, None] / RADIUS) ** 2
    grid = np.stack([r[:, None] * np.cos(a), r[:, None] * np.sin(a), z[:, None] + warp], -1)
    return [sheet(grid, np.stack([np.broadcast_to(r[:, None], warp.shape), np.broadcast_to(a * 3, warp.shape)], -1), 0, around=True)]


@njit
def loud(r, a, ends):
    """How far the groove swings here: a slow song, a loud one, a beat that shows as spokes."""
    song = 0
    while song < 5 and r < ends[song + 1]:
        song += 1
    if r > ends[0] or r < ends[5]:
        return 0.0, 1.0
    gap = 1.0
    for e in ends:
        gap = min(gap, abs(r - e) / 0.045)
    quiet = 1 - step(0.55, 1.0, gap)
    phrase = 0.5 + 0.5 * noise(r * 9.0, song * 7.3, 0.0, 61)
    bar = 0.5 + 0.5 * noise(r * 46.0, song * 3.1, 0.0, 63)
    beat = 0.5 + 0.5 * noise(a * 7.0 / TAU * 6 + r * 1.2, r * 30.0, 0.0, 67)
    return (0.25 + 0.5 * phrase + 0.25 * bar) * (0.72 + 0.5 * beat) * (1 - quiet), quiet


@njit
def vinyl(tex, thing, p, n, along, s, back, eye):
    ends, k = tex[0], tex[1]
    body, paper, ink = (k[0], k[1], k[2]), (k[3], k[4], k[5]), (k[6], k[7], k[8])
    r, a = math.hypot(p[0], p[1]), math.atan2(p[1], p[0])
    ring = (-p[1] / r, p[0] / r, 0.0)  # the way the groove runs
    if r < 5.0 and n[2] > 0.5:
        # The label: paper, a wide band of the second colour, and a pressed ring.
        c = paper
        q = step(0.02, 0.0, abs(r - 4.2) - 0.46)
        c = mix(c, ink, q)
        c = mix(c, ink, step(0.02, 0.0, abs(r - 1.75) - 0.03))
        fibre = 1 + 0.05 * hills(p[0] * 30, p[1] * 30, 0.0, 71, 3)
        dent = 0.12 * math.exp(-((r - 3.35) / 0.03) ** 2) * (1 if r > 3.35 else -1)
        out = (p[0] / r, p[1] / r, 0.0)
        return (c[0] * fibre, c[1] * fibre, c[2] * fibre, 0.55, 0.55, 0.04, 0.0, 0.0, 0.0, 0.0, 0.2, 0.30 * c[0], 0.29 * c[1], 0.28 * c[2]), unit(add(n, mul(out, dent)))
    if n[2] < 0.5 or r > 14.72:
        return (body[0], body[1], body[2], 0.10, 0.10, 0.05, 0.0, 0.62, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0), n
    swing, quiet = loud(r, a, ends)
    across = 0.10 + 0.30 * swing
    lengthwise = 0.035 + 0.05 * swing
    if r < ends[5]:
        # The run-out: bare, polished plastic with one groove winding in to the label.
        turns = (ends[5] - r) / 0.42 + a / TAU
        one = abs(turns - round(turns)) * 0.42
        across, lengthwise = 0.06 + 0.3 * step(0.03, 0.01, one), 0.05
    tone = 1 - 0.30 * swing + 0.05 * noise(p[0] * 0.6, p[1] * 0.6, 0.0, 73)
    c = mul(body, tone)
    # Two walls at 45 degrees meet in every groove; half the light sees one and half the other.
    out = (p[0] / r, p[1] / r, 0.0)
    lean = 0.10 * noise(r * 120.0, a * 2.0, 0.0, 77) * (1 - quiet)
    bent = unit(add(n, mul(out, lean)))
    # `along` must follow the groove, and the grid runs outward first, so rough along it and smooth across.
    return (c[0], c[1], c[2], across, lengthwise, 0.06, 0.0, 0.55, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0), bent


@njit
def night(tex, d):
    k = 0.015 + 0.05 * max(d[2], 0.0)
    return (k * 1.3, k * 0.7, k * 1.5)


def clear(image, eye):
    """Let what is under the record through its smooth parts, all but where the lamp shines back off them."""
    tall, wide = image.shape[:2]
    u, v = (np.arange(wide) + 0.5) / wide * 2 - 1, ((np.arange(tall) + 0.5) / tall * 2 - 1) * tall / wide
    ray = eye.f + eye.r * u[None, :, None] + eye.d * v[:, None, None]
    p = eye.eye + ray * ((THICK - eye.eye[2]) / ray[..., 2])[..., None]
    r = np.hypot(p[..., 0], p[..., 1])
    ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    # The far rim is seen along its edge, through far more plastic, so it stays a clean line against the sky.
    near = ease(2.0, -6.0, p[..., 1])
    through = np.maximum(0.04, (0.06 + 0.46 * near) * ease(14.48, 14.66, r))
    for e in ENDS:
        through = np.maximum(through, 0.46 * (1 - ease(0.03, 0.10, abs(r - e))))
    through = np.where(r < ENDS[-1], np.maximum(through, 0.20), through) * (r > LABEL + 0.05)
    shine = ease(0.62, 0.92, image[..., :3] @ np.array([0.2126, 0.7152, 0.0722]))
    return np.dstack([image[..., :3], image[..., 3] * (1 - through * (1 - shine))])


def side(k, scale: float, samples: int):
    """The left of one side from straight above, its middle on the picture's right edge: rim at the top, label at the foot."""
    lamps = [
        lamp((-30, 62, 46), (-3, 9, 0), 7, 60, (210, 190, 162), up=(0, 0, 1), fade=0.45),
        lamp((0, 6, -30), (0, 8, 0), 70, 50, (3.4, 3.0, 2.6), up=(0, 1, 0), fade=0.3),
        lamp((-6, 8, 60), (-4, 9, 0), 40, 40, (0.9, 0.85, 0.8), up=(0, 1, 0), fade=0.5),
    ]
    x0, x1, y0, y1 = SIDE
    eye = Camera(((x0 + x1) / 2, (y0 + y1) / 2, 60), ((x0 + x1) / 2, (y0 + y1) / 2, 0), x1 - x0, up=(0, 1, 0), flat=True)
    plain = np.array([ENDS[0]] * 5 + [ENDS[5]])
    return expose(Scene(record(under=False)), lamps, vinyl, eye, round((x1 - x0) * FINE * scale), round((y1 - y0) * FINE * scale), samples, sky=night, tex=(plain, k), bounces=5)


def divider(wide: float, tall: float, at: float, tab: float, high: float, middle, turn: float) -> str:
    """One record-bin divider, its tab cut from the same card, turned about its foot and set down by its middle."""
    corners = [(0, high), (at, high), (at + high * 0.4, 0), (at + tab, 0), (at + tab + high * 0.4, high), (wide, high), (wide, tall), (0, tall)]
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    put = lambda q: np.array([middle[0] + (q[0] - wide / 2) * c - (q[1] - tall / 2) * s, middle[1] + (q[0] - wide / 2) * s + (q[1] - tall / 2) * c])
    path = ""
    for i, q in enumerate(corners):
        q, before, after = (np.array(v, float) for v in (q, corners[i - 1], corners[(i + 1) % len(corners)]))
        a, b = (q + (v - q) * min(1.8 / np.linalg.norm(v - q), 0.4) for v in (before, after))
        path += "{}{:.1f} {:.1f}Q{:.1f} {:.1f} {:.1f} {:.1f}".format("L" if i else "M", *put(a), *put(q), *put(b))
    return path + "Z"


def drawings(out: Path) -> None:
    """The design's pattern and its ornament."""
    ink = "#3a0533"
    x, y = 1468, 70
    body = f'<circle cx="{x}" cy="{y}" r="62" fill="#f2a3c9"/><circle cx="{x}" cy="{y}" r="43" fill="none" stroke="{ink}" stroke-width="5"/><circle cx="{x}" cy="{y}" r="8" fill="{ink}"/>'
    body += f'<path d="{divider(142, 124, 18, 66, 20, (1556, 92), -9)}" fill="#c9b2ff" stroke="{ink}" stroke-width="10" paint-order="stroke"/>'
    draw(out / "divider-corner.svg", 1600, 1600, "Run-Out's pattern: a record standing behind one record-bin divider, at a cover's top-right corner. Both are inside the last 208 px\n     of the 1600 px tile and its first 168, clear of the title on a slide and on a wide page. Drawn by tools/render-run-out.py.", body)
    # One side of a record pulled out straight: a length of groove for every song, as long as the song, then the run-out to the label
    x, lines = 1.5, ""
    for a, b in zip(ENDS, ENDS[1:]):
        length = (a - b) / (ENDS[0] - ENDS[-1]) * 214
        lines += "".join(f"M{x:.1f} {y}h{length:.1f}" for y in (5, 11, 17))
        x += length + 5
    lines += f"M{x:.1f} 11H{300 - 21.5:.1f}"
    draw(out / "side-in-line.svg", 300, 22, "Run-Out's ornament: one side of a record pulled out straight. Five songs, each as long as it lasts, then the run-out, which goes\n     on to the label by itself. One orange, which holds on a dark cover and on the page. Drawn by tools/render-run-out.py.",
         f'<path d="{lines}" fill="none" stroke="#e2611a" stroke-width="3"/><circle cx="289" cy="11" r="8.5" fill="none" stroke="#e2611a" stroke-width="3"/><circle cx="289" cy="11" r="2.4" fill="#e2611a"/>')


def main() -> int:
    p = argparse.ArgumentParser(prog="render-run-out.py", description="Make the pictures of the built-in design Run-Out.")
    p.add_argument("out", type=Path, help="the folder to write the pictures into")
    p.add_argument("--wide", type=int, default=2400)
    p.add_argument("--samples", type=int, default=400)
    p.add_argument("--scale", type=float, default=1.0, help="how large the picture from above is drawn")
    p.add_argument("--only", choices=["record", "side", "drawings"], help="one of them alone")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    k = np.array([*linear("#ff7a1f"), *linear("#f3ead9"), *linear("#5d0550")])
    if args.only in (None, "drawings"):
        drawings(args.out)
    if args.only in (None, "side"):
        write(args.out / "side.webp", picture(side(k, args.scale, args.samples), 1.0, shoulder=0.6), 84)
    if args.only not in (None, "record"):
        return 0
    lamps = [
        lamp((9, 60, 17), (0, 0, 0), 15, 7, (21, 18.5, 15), up=(0, 0, 1), fade=0.35),
        lamp((0, 10, -30), (0, 4, 0), 70, 50, (3.4, 3.0, 2.6), up=(0, 1, 0), fade=0.3),
        lamp((-16, 4, 50), (0, 0, 0), 30, 30, (5.2, 4.8, 4.6), up=(0, 0, 1), fade=0.5),
    ]
    tall = round(args.wide * 0.34)
    eye = Camera((0, -40, 9.6), (0, -3.2, 0), 26, up=(0, 0, 1), lens=0.14, focus=(0, -8, 0))
    raw = expose(Scene(record()), lamps, vinyl, eye, args.wide, tall, args.samples, sky=night, tex=(np.array(ENDS), k), bounces=5)
    write(args.out / "record.webp", clear(picture(raw, 1.0, shoulder=0.6), eye), 86)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
