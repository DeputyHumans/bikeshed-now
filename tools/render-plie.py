#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design Plié: silk thrown over a barre, and lengths of it hung straight down (SPEC §25).

Usage:
    python3 tools/render-plie.py <out dir> [--wide 2400] [--samples 400] [--steps 3600] [--only barre|silk|class|cloth|drawings]

It needs what tools/render_light.py names. The silk is not drawn. It is a net of
threads that is gathered, laid over the barre and let fall, with its own weight,
the barre and itself to stop it, until it hangs still. The lengths in the menu
and the timetable are the same net, pinned along its head. The pattern is
traced from the picture of it; the ornament is drawn. Lengths are in metres.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit
from scipy.ndimage import binary_closing, binary_opening, gaussian_filter, label, zoom

from render_light import TAU, Camera, Mesh, Scene, add, cross, dot, draw, expose, film, hills, lamp, linear, mix, mul, noise, picture, seen, sheet, srgb, step, sub, traced, unit, write

BARRE = 0.021
CLASSES = {"ballet": "#ff8570", "tap": "#f7c53b", "jazz": "#2fb59b", "swing": "#4a7dee"}
# The timetable's cloths are written on: each one's colour, how light its middle is and how rich.
HUNG = {"ballet": ("#ff8570", 0.45, 1.15), "tap": ("#f7c53b", 0.62, 1.0), "jazz": ("#4fc7ae", 0.50, 1.0), "swing": ("#86a6ff", 0.49, 1.05)}
KNOT = 0.0045  # between one thread of the net and the next
LONG = 0.66  # how much of a pleat is on top


def thrown(seed: int = 4):
    """The silk as a hand leaves it: over the barre, down in a dip, and over the barre again, gathered where it crosses.

    Each thread runs the length of the cloth. Those nearer the lower edge have further to go between the two
    crossings, so they hang deeper, and what is left over goes to the tails.
    """
    draw = np.random.default_rng(seed)
    over, long = 104, 1.98
    down = int(long / KNOT)
    w = np.linspace(0, 1, over)
    dip = 0.865 + 0.43 * w ** 1.1  # the length between the crossings
    middle = long / 2 + 0.03
    left, right = -0.410 - 0.145 * w, 0.400 + 0.150 * w
    s = np.arange(down) * KNOT
    arc = math.pi * (BARRE + 0.010)
    p = np.empty((down, over, 3))
    for i in range(over):
        a, b = middle - dip[i] / 2, middle + dip[i] / 2
        span = right[i] - left[i]
        # A parabola as long as the thread between its crossings.
        lo, hi = 0.0, 2.0
        u = np.linspace(-1, 1, 801)
        for _ in range(40):
            d = (lo + hi) / 2
            run = np.sum(np.hypot(np.diff(u) * span / 2, np.diff(d * (1 - u * u))))
            lo, hi = (d, hi) if run < dip[i] - arc else (lo, d)
        way = np.concatenate([[0], np.cumsum(np.hypot(np.diff(u) * span / 2, np.diff(d * (1 - u * u))))])
        r = BARRE + 0.004
        for j in range(down):
            q = s[j]
            if a + arc / 2 <= q <= b - arc / 2:
                k = np.interp(q - a - arc / 2, way, u)
                p[j, i] = ((left[i] + right[i]) / 2 + k * span / 2, -d * (1 - k * k), r)
                continue
            x, e = (left[i], q - a) if q < middle else (right[i], b - q)  # from the crossing, toward the front
            turn = np.clip(e / arc, -0.5, 0.5) * math.pi
            p[j, i] = (x + (0.10 if q < middle else -0.10) * min(e + arc / 2, 0), r * math.cos(turn) + min(e + arc / 2, 0), r * math.sin(turn))
    # Across, the cloth is wider than the way it has to go, so it lies in pleats that lean over one another:
    # `LONG` of each pleat goes on, and the rest comes back beneath.
    cuts = np.cumsum(np.concatenate([[0], draw.uniform(0.085, 0.165, 14)]))
    cuts = np.unique(np.concatenate([np.round(cuts[cuts < 0.93] * (over - 1)), [over - 1]])).astype(int)
    out = p.copy()
    for a, b in zip(cuts[:-1], cuts[1:]):
        count = b - a
        turn = a + round(LONG * count)
        chord = p[:, b] - p[:, a]
        g = np.clip(np.linalg.norm(chord, axis=1) / (count * KNOT), 1e-3, 0.98)
        base = chord / np.linalg.norm(chord, axis=1)[:, None]
        f = (turn - a) / count
        c1 = np.clip((g * g + 2 * f - 1) / (2 * g * f), -0.5, math.cos(math.radians(9)))
        c2 = np.clip((g - f * c1) / (1 - f), -1, 1)
        s1 = np.sqrt(1 - c1 ** 2)
        s2 = -s1 * f / (1 - f)
        # Outward from the barre where it crosses, and toward the reader everywhere else.
        m = (p[:, a] + p[:, b]) / 2
        on = np.hypot(m[:, 1], m[:, 2]) < BARRE + 0.012
        face = np.where(on[:, None], np.stack([0 * m[:, 0], m[:, 1], m[:, 2]], -1), np.array([0, 0, 1.0]) * np.where(m[:, 2] < 0, -1, 1)[:, None])
        face = face - base * np.sum(face * base, axis=1)[:, None]
        face /= np.maximum(np.linalg.norm(face, axis=1), 1e-9)[:, None]
        for i in range(a + 1, b):
            k, back = min(i, turn) - a, max(i - turn, 0)
            out[:, i] = p[:, a] + KNOT * (base * (c1 * k + c2 * back)[:, None] + face * (s1 * k + s2 * back)[:, None])
    held = (np.hypot(p[..., 1], p[..., 2]) < BARRE + 0.005) & (p[..., 1] > 0.55 * BARRE)
    return out, held.astype(np.int8)


def length(seed: int, wide: float, tall: float, pins: int, full: float, dip: float):
    """A length of silk hung straight down: pinned here and there along its head, slack between, and cut `dip` longer in the middle.

    Answers the net, what is held, and how many knots of each thread are left once the hem is cut.
    """
    draw = np.random.default_rng(seed)
    over, down = int(wide * full / KNOT) + 1, int((tall + dip) / KNOT) + 4
    # Where the pins are, as a share of the width: no two gaps alike, and no two as slack.
    gap = draw.uniform(0.5, 1.5, pins - 1)
    at = np.concatenate([[0], np.cumsum(gap)]) / gap.sum()
    slack = 1 + (full - 1) * draw.uniform(0.35, 1.65, pins - 1)
    cloth = np.concatenate([[0], np.cumsum(np.diff(at) * slack)])
    cloth = cloth / cloth[-1] * (over - 1)
    k = np.arange(over)
    u = np.interp(k, cloth, at)
    which = np.clip(np.searchsorted(cloth, k, side="right") - 1, 0, pins - 2)
    lean = (k - cloth[which]) / (cloth[which + 1] - cloth[which])
    need = np.diff(cloth) * KNOT / (np.diff(at) * wide)  # how much longer than its gap each stretch is
    bulge = np.sqrt(np.maximum(need - 1, 0)) * np.diff(at) * wide * 0.62
    p = np.empty((down, over, 3))
    p[..., 0], p[..., 2] = u * wide - wide / 2, 0.004 + bulge[which] * np.sin(lean * math.pi)
    p[..., 1] = -np.arange(down)[:, None] * KNOT
    held = np.zeros((down, over), np.int8)
    for c in cloth:
        held[0, max(round(c) - 1, 0):round(c) + 2] = 2
    side = np.linspace(-1, 1, over)
    keep = tall + dip * (1 - side ** 2) ** 0.8 + 0.004 * np.interp(side, np.linspace(-1, 1, 7), draw.uniform(-1, 1, 7))
    return p, held, gaussian_filter(np.minimum(keep / KNOT, down - 1.0), 2.0, mode="nearest")


@njit
def _pull(p, w, a, b, rest, give):
    d0, d1, d2 = p[b, 0] - p[a, 0], p[b, 1] - p[a, 1], p[b, 2] - p[a, 2]
    long = math.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-12
    k = give * (long - rest) / long / 2
    p[a, 0] += k * d0
    p[a, 1] += k * d1
    p[a, 2] += k * d2
    p[b, 0] -= k * d0
    p[b, 1] -= k * d1
    p[b, 2] -= k * d2


@njit
def fall(p, held, rows, cols, knot, barre, steps):
    """Let the net hang. Threads barely stretch, the weave slips a little, and folds resist being sharp."""
    n = rows * cols
    v = np.zeros_like(p)
    was = p.copy()
    h = 1 / 60 / 22
    size = 1.5 * knot
    thick = 0.80 * knot
    table = 1 << 18
    head, after = np.full(table, -1, np.int64), np.full(n, -1, np.int64)
    for s in range(steps):
        calm = 0.9985 if s < steps * 0.6 else 0.992
        for i in range(n):
            # A breath of air while it falls, gone before it settles.
            air = 0.25 * math.sin(p[i, 0] * 23 + s * 0.004) * max(0.0, 1 - s / (0.35 * steps)) if s else 0.0
            v[i, 1] -= 9.81 * h
            v[i, 2] += air * h
            for k in range(3):
                v[i, k] *= calm
                was[i, k] = p[i, k]
                p[i, k] += h * v[i, k]
        for turn in range(2):
            for j in range(rows):
                for i in range(cols - 1):
                    a = j * cols + i
                    _pull(p, 1, a, a + 1, knot, 0.95)
            for j in range(rows - 1):
                for i in range(cols):
                    a = j * cols + i
                    _pull(p, 1, a, a + cols, knot, 1.0)
            for j in range(rows - 2, -1, -1):
                for i in range(cols):
                    a = j * cols + i
                    _pull(p, 1, a, a + cols, knot, 1.0)
        for j in range(rows - 1):
            for i in range(cols - 1):
                a = j * cols + i
                _pull(p, 1, a, a + cols + 1, knot * 1.41421356, 0.10)
                _pull(p, 1, a + 1, a + cols, knot * 1.41421356, 0.10)
        for j in range(rows):
            for i in range(cols - 3):
                a = j * cols + i
                _pull(p, 1, a, a + 3, 3 * knot, 0.016)
        for j in range(rows - 3):
            for i in range(cols):
                a = j * cols + i
                _pull(p, 1, a, a + 3 * cols, 3 * knot, 0.012)
        if s % 2 == 0:  # cloth does not pass through cloth
            head[:] = -1
            for i in range(n):
                key = (int(math.floor(p[i, 0] / size)) * 73856093 ^ int(math.floor(p[i, 1] / size)) * 19349663 ^ int(math.floor(p[i, 2] / size)) * 83492791) & (table - 1)
                after[i] = head[key]
                head[key] = i
            for i in range(n):
                cx, cy, cz = int(math.floor(p[i, 0] / size)), int(math.floor(p[i, 1] / size)), int(math.floor(p[i, 2] / size))
                for q in range(27):
                    key = ((cx + q % 3 - 1) * 73856093 ^ (cy + (q // 3) % 3 - 1) * 19349663 ^ (cz + q // 9 - 1) * 83492791) & (table - 1)
                    b = head[key]
                    while b >= 0:
                        if b > i:
                            d0, d1, d2 = p[b, 0] - p[i, 0], p[b, 1] - p[i, 1], p[b, 2] - p[i, 2]
                            e = d0 * d0 + d1 * d1 + d2 * d2
                            if 1e-14 < e < thick * thick:
                                e = math.sqrt(e)
                                k = 0.5 * (thick - e) / e
                                for m, d in ((0, d0), (1, d1), (2, d2)):
                                    p[i, m] -= k * d
                                    p[b, m] += k * d
                        b = after[b]
        for i in range(n):
            r = math.sqrt(p[i, 1] ** 2 + p[i, 2] ** 2)
            if held[i] == 2:  # pinned
                for k in range(3):
                    p[i, k], v[i, k] = was[i, k], 0.0
                continue
            if held[i]:  # where it crosses it cannot slide, only be drawn down flat against the barre
                r0 = math.sqrt(was[i, 1] ** 2 + was[i, 2] ** 2)
                k = min(max(r, barre + 0.0012), r0) / r0
                p[i, 0], p[i, 1], p[i, 2] = was[i, 0], was[i, 1] * k, was[i, 2] * k
                v[i, 0], v[i, 1], v[i, 2] = 0.0, 0.0, 0.0
                continue
            if r < barre + 0.0012:
                k = (barre + 0.0012) / max(r, 1e-9)
                p[i, 1] *= k
                p[i, 2] *= k
                for m in range(3):  # silk on lacquer: it grips, but not for good
                    p[i, m] -= 0.55 * (p[i, m] - was[i, m])
            for k in range(3):
                v[i, k] = (p[i, k] - was[i, k]) / h
    return p


def spread(net, cut=None, fine: int = 4):
    """A finer sheet through the net, its threads evened out; `cut` is how far down each thread goes."""
    rows, cols = net.shape[:2]
    if cut is not None:
        s = np.linspace(0, 1, rows)
        net = np.stack([np.stack([np.interp(s * cut[i], np.arange(rows), net[:, i, k]) for i in range(cols)], 1) for k in range(3)], -1)
    smooth = np.stack([zoom(net[..., k], (((rows - 1) * fine + 1) / rows, ((cols - 1) * fine + 1) / cols), order=3, grid_mode=False) for k in range(3)], -1)
    i, j = np.meshgrid(np.arange(smooth.shape[0]), np.arange(smooth.shape[1]), indexing="ij")
    return sheet(smooth, np.stack([j * KNOT / fine, i * KNOT / fine], -1), 0)


def hanging(seed: int, wide: float, tall: float, pins: int, full: float, dip: float, steps: int):
    """One length, hung still and seen from a little above: the silk, and a camera that takes in all of it and no more."""
    net, held, cut = length(seed, wide, tall, pins, full, dip)
    rows, cols = net.shape[:2]
    hung = fall(net.reshape(-1, 3).copy(), held.reshape(-1), rows, cols, KNOT, -1.0, steps).reshape(rows, cols, 3)
    silk = spread(np.stack([gaussian_filter(hung[..., k], (1.5, 1.2), mode="nearest") for k in range(3)], -1), cut)
    tip = math.radians(24)
    up, back = np.array([0, math.cos(tip), -math.sin(tip)]), np.array([0, math.sin(tip), math.cos(tip)])
    low, high, left, right = (silk.p @ up).min(), (silk.p @ up).max(), silk.p[:, 0].min(), silk.p[:, 0].max()
    at = np.array([(left + right) / 2, 0, 0]) + up * (low + high) / 2
    return silk, Camera(at + back * 5, at, right - left, flat=True), (high - low) / (right - left)


def legible(raw, middle: float, rich: float = 1.0, least: float = 0.28):
    """An RGBA picture to write on in dark ink: lit until its middle tone is `middle`, its folds shallower than they hang,
    and nothing in it darker than `least`, all three luminances in linear light."""
    cover = np.clip(raw[..., 3:4], 0, 1)
    c = np.clip(raw[..., :3] / np.maximum(cover, 1e-5), 1e-5, None)
    weigh = np.array([0.2126, 0.7152, 0.0722])
    c = c * middle / np.median((c @ weigh)[cover[..., 0] > 0.99])
    light = c @ weigh
    to, soft = middle * (light / middle) ** 0.75, 0.05
    to = least + soft * np.log1p(np.exp(np.clip((to - least) / soft, -40, 40)))
    c = c * (to / light)[..., None]
    c = np.clip(to[..., None] + (c - to[..., None]) * rich, 0, None)
    return np.concatenate([srgb(film(c, shoulder=0.8)), cover], -1)


def barre(half: float = 1.6) -> Mesh:
    n = 720
    a = np.linspace(0, TAU, n, endpoint=False)
    x = np.linspace(-half, half, 400)
    grid = np.stack([np.broadcast_to(x[:, None], (400, n)), np.broadcast_to(BARRE * np.sin(a), (400, n)), np.broadcast_to(BARRE * np.cos(a), (400, n))], -1)
    return sheet(grid, np.stack([grid[..., 0], np.broadcast_to(a, (400, n))], -1), 1, around=True)


@njit
def studio(tex, thing, p, n, along, s, back, eye):
    k = tex[0]
    if thing == 1:  # ash, sanded and lacquered: pale, with the year's growth in long open lines
        wave = 0.004 * noise(p[0] * 3.0, p[1] * 30, p[2] * 30, 7)
        ring = (p[1] * 0.75 + p[2] * 0.45 + wave + 0.012 * noise(p[0] * 0.9, 0.0, 0.0, 9)) * 420
        early = 0.5 + 0.5 * math.sin(ring + 1.2 * noise(p[0] * 2, p[1] * 60, p[2] * 60, 11))
        pore = step(0.35, 0.75, hills(p[0] * 38, p[1] * 1500, p[2] * 1500, 13, 2) + 0.25) * early * early
        fibre = hills(p[0] * 16, p[1] * 2600, p[2] * 2600, 15, 3)
        c = mix((0.74, 0.54, 0.34), (0.56, 0.35, 0.18), 0.55 * early * early)
        c = mul(c, 1 + 0.10 * fibre - 0.42 * pore)
        return (c[0], c[1], c[2], 0.5, 0.4, 0.04, 0.0, 0.0, 0.8, 0.0, 0.16, 0.0, 0.0, 0.0), n
    colour = (k[0], k[1], k[2])
    # Satin: long floating threads down the length shine in a band across them, and a slub now and then lies thicker.
    across, down = s[0], s[1]
    slub = step(0.55, 0.9, noise(across * 900, down * 11, 0.0, 21)) * 0.5 + 0.25 * noise(across * 2600, down * 60, 0.0, 23)
    weave = math.sin(across * TAU * 3300) * 0.02
    c = mul(colour, 1 + 0.035 * slub)
    t = along
    bent = unit(add(n, mul(t, 0.035 * slub + weave)))
    return (c[0], c[1], c[2], 0.27, 0.13, 0.06, 0.46, 0.08, 0.0, 0.35, 0.2, 0.0, 0.0, 0.0), bent


@njit
def daylight(tex, d):
    """A studio with tall windows on the left, and a pale floor."""
    k = 0.10 + 0.30 * max(-d[0], 0.0) ** 2 + 0.10 * max(d[1], 0.0) + 0.16 * max(-d[1], 0.0) ** 2
    return (k * 0.99, k * 0.98, k * 1.04)


def cloths(args) -> None:
    """The menu's silk, and a cloth in each colour for the timetable: three lengths side by side, the higher the level the deeper the dip."""
    lamps = [lamp((-1.6, 1.1, 1.9), (0, -0.2, 0), 0.9, 1.7, (11.5, 11.1, 10.6), fade=0.2), lamp((1.5, 0.2, 1.6), (0, -0.2, 0), 0.6, 1.6, (4.2, 4.1, 4.5), fade=0.4)]
    look = lambda silk, eye, colour, wide, tall: expose(Scene([silk]), lamps, studio, eye, wide, tall, args.samples, sky=daylight, tex=(np.array([*linear(colour)]),), bounces=5)
    silk, eye, high = hanging(9, 0.80, 0.42, 11, 1.17, 0.035, 2600)
    wide = round(args.wide * 0.6)
    write(args.out / "silk-menu.webp", legible(look(silk, eye, "#ff8570", wide, round(wide * high)), 0.46, 1.15, 0.31), 82)
    cell, tall, gap = round(args.wide / 5), round(args.wide / 5 * 0.62), 4
    lengths = [hanging(seed, 0.22, 0.115, pins, full, dip, 2600) for seed, pins, full, dip in ((3, 4, 1.16, 0.012), (12, 4, 1.20, 0.040), (8, 4, 1.24, 0.072))]
    for name, (colour, middle, rich) in HUNG.items():
        strip = np.zeros((tall, cell * 3, 4))
        for i, (silk, eye, high) in enumerate(lengths):
            # Each fills its third, whatever its own height, because a page stretches it to the class it is.
            whole = legible(look(silk, eye, colour, cell - 2 * gap, round((cell - 2 * gap) * high)), middle, rich)
            whole[..., :3] *= whole[..., 3:]
            fit = np.stack([np.clip(zoom(whole[..., k], (tall / whole.shape[0], 1), order=1, grid_mode=True, mode="nearest"), 0, 1) for k in range(4)], -1)
            fit[..., :3] /= np.maximum(fit[..., 3:], 1e-5)
            strip[:, i * cell + gap:(i + 1) * cell - gap] = np.clip(fit, 0, 1)
        write(args.out / f"cloth-{name}.webp", strip, 80)


def drawings(out: Path) -> None:
    """The design's pattern, traced from the picture in `out`, and its ornament, drawn."""
    # The pattern: one end of the barre with the silk over it, running off the right edge, 200 px wide.
    silk = seen(out / "silk.webp", 2400)
    r, g = silk[..., 0], silk[..., 1]
    rail = np.nonzero(silk[:, 2300, 3] > 0.95)[0]
    redder = (r - g) / np.maximum(r, 1e-3)
    down = np.arange(silk.shape[0])[:, None]
    by_rail = (down > rail[0] - 4) & (down < rail[-1] + 5)  # the silk colours the wood under it
    cloth = (silk[..., 3] > 0.9) & (redder > np.where(by_rail, 0.46, 0.27))
    # The light on top of a fold is as pale as wood, but it has silk on both sides of it.
    cloth |= binary_closing(cloth, disc(34)) & (silk[..., 3] > 0.9) & (redder > 0.16)
    cloth = binary_closing(cloth, disc(7))
    parts, _ = label(binary_opening(cloth, iterations=2))
    cloth = parts == np.argmax(np.bincount(parts[parts > 0]))
    left, right, head, foot = 200, 1560, 130, 1090
    near = np.dstack([np.where(cloth[..., None], silk[..., :3], 0), cloth])[head:foot, left:right]
    near = near.reshape((foot - head) // 2, 2, (right - left) // 2, 2, 4).mean((1, 3))
    near[..., :3] /= np.maximum(near[..., 3:], 1e-3)
    wide, top = 200, 18
    k = wide / (right - left)
    a, b = top + (rail[0] - head) * k, top + (rail[-1] + 1 - head) * k
    # In the wall's own violets: half of coral and half of periwinkle is mud, and a deck draws its pattern at half strength.
    # And only as far apart as silk is: from near black to near white the folds look like tin.
    dark, light = "#5540b8", "#efeaff"
    wood = [silk[rail[0] + round(q * (len(rail) - 1)), 2280:2340, :3].mean() for q in np.linspace(0, 1, 9)]
    stops = "".join(f'<stop offset="{i / 8:g}" stop-color="#{"".join(f"{int(v * 0.96 * 255 + 0.5):02x}" for v in (0.80 * c + 0.06, 0.74 * c + 0.04, 0.9 * c + 0.2))}"/>' for i, c in enumerate(np.clip(wood, 0, 0.85)))
    bar = f'<linearGradient id="wood" x1="0" y1="{a:.1f}" x2="0" y2="{b:.1f}" gradientUnits="userSpaceOnUse">{stops}</linearGradient>'
    bar += f'<path d="M1600 {a:.1f}V{b:.1f}H{1600 - wide + 10:.1f}a{(b - a) / 2:.1f} {(b - a) / 2:.1f} 0 0 1 0 {a - b:.1f}Z" fill="url(#wood)"/>'
    says = "Plié's pattern: the end of a barre in a cover's top-right corner with silk thrown over it, inside the last 200 px of the 1600 px tile\n     and above y 160, clear of the title on a slide and on a wide page. Traced from the design's picture, in violets, by tools/render-plie.py."
    draw(out / "silk-corner.svg", 1600, 1600, says, bar + traced(near, wide, (1600 - wide, top), levels=16, name="silk", soft=0.9, slack=0.12, inks=(dark, light)))
    # The ornament: three swags, a shallow one, a deep one and a shallow one, whole from end to end.
    for name, wood, light, deep, says in (("", "#25124f", "#f2735f", "#c9432f", "Plié's ornament: silk over a barre in three swags, up, down and up again, set under a title."), ("-dark", "#fff8ef", "#f08370", "#c24c39", "Plié's ornament by night.")):
        hung = "".join(swag(at, 4, span, dip, gather, head, light, deep) for at, span, dip, gather, head in ((10, 90, 15, 11, 3.5), (96, 108, 26, 13, 7), (200, 90, 15, 11, 3.5)))
        draw(out / f"swags{name}.svg", 300, 32, says, f'{hung}<path d="M2 4H298" stroke="{wood}" stroke-width="4" stroke-linecap="round"/>')


def disc(radius: int):
    """A round brush."""
    y, x = np.ogrid[-radius:radius + 1, -radius:radius + 1]
    return x * x + y * y <= radius * radius


def swag(left: float, top: float, span: float, dip: float, gather: float, head: float, light: str, deep: str) -> str:
    """One swag: it is gathered into `gather` at each end, its hem falls by `dip`, its upper edge by `head`, and its lower half is in shade."""
    def bow(inset: float, falls: float) -> tuple[str, str, str, str]:
        a, b, c, y = left + inset, left + span - inset, falls / 0.75, top  # a curve that reaches down three quarters of the way to its handles
        n = [f"{v:.2f}" for v in (a, y, a + (b - a) * 0.2, y + c, b - (b - a) * 0.2, y + c, b, y)]
        return f"{n[0]} {n[1]}", f"C{n[2]} {n[3]} {n[4]} {n[5]} {n[6]} {n[7]}", f"{n[6]}", f"C{n[4]} {n[5]} {n[2]} {n[3]} {n[0]} {n[1]}Z"
    hem, inner = bow(0, dip), bow(gather, head)
    shade, fold = bow(gather * 0.35, dip - (dip - head) * 0.34), bow(gather * 0.7, head + (dip - head) * 0.3)
    parts = f'<path d="M{hem[0]}{hem[1]}H{inner[2]}{inner[3]}" fill="{light}"/><path d="M{hem[0]}{hem[1]}H{shade[2]}{shade[3]}" fill="{deep}"/>'
    return parts + f'<path d="M{fold[0]}{fold[1]}" fill="none" stroke="{deep}" stroke-width="1.200"/>'


def main() -> int:
    p = argparse.ArgumentParser(prog="render-plie.py", description="Render the picture of the built-in design Plié.")
    p.add_argument("out", type=Path, help="the folder to write the picture into")
    p.add_argument("--wide", type=int, default=2400)
    p.add_argument("--samples", type=int, default=400)
    p.add_argument("--steps", type=int, default=3600)
    p.add_argument("--seed", type=int, default=4)
    p.add_argument("--only", choices=["barre", "silk", "class", "cloth", "drawings"], help="one kind of picture, for trying; the drawings are traced from the pictures already there")
    p.add_argument("--hung", type=Path, help="keep the hanging silk here, and use it if it is there")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.only == "drawings":
        drawings(args.out)
        return 0
    if args.only in (None, "cloth"):
        cloths(args)
    if args.only == "cloth":
        return 0
    if args.hung and args.hung.exists():
        hung = np.load(args.hung)
    else:
        net, held = thrown(args.seed)
        rows, cols = net.shape[:2]
        hung = fall(net.reshape(-1, 3).copy(), held.reshape(-1), rows, cols, KNOT, BARRE, args.steps).reshape(rows, cols, 3)
        if args.hung:
            np.save(args.hung, hung)
    # A net is coarser than silk. Even it out, most of all where it is gathered over the barre.
    rows, cols = hung.shape[:2]
    even = np.stack([gaussian_filter(hung[..., k], (1.6, 1.0), mode="nearest") for k in range(3)], -1)
    tight = np.stack([gaussian_filter(hung[..., k], (2.5, 3.4), mode="nearest") for k in range(3)], -1)
    by = np.clip(1 - (np.hypot(even[..., 1], even[..., 2]) - BARRE - 0.02) / 0.05, 0, 1) * (even[..., 1] > -0.03)
    by = gaussian_filter(by.astype(float), 3)[..., None]
    hung = even * (1 - by) + tight * by
    r = np.hypot(hung[..., 1], hung[..., 2])
    out = np.maximum(r, BARRE + 0.0015) / np.maximum(r, 1e-9)
    hung[..., 1:] *= out[..., None]
    fine = 4
    smooth = np.stack([zoom(hung[..., k], (((rows - 1) * fine + 1) / rows, ((cols - 1) * fine + 1) / cols), order=3, grid_mode=False) for k in range(3)], -1)
    i, j = np.meshgrid(np.arange(smooth.shape[0]), np.arange(smooth.shape[1]), indexing="ij")
    silk = sheet(smooth, np.stack([j * KNOT / fine, i * KNOT / fine], -1), 0)
    lamps = [
        lamp((-2.3, 1.5, 1.7), (0, -0.2, 0), 1.0, 1.9, (17.0, 16.4, 15.6), fade=0.15),
        lamp((2.2, 0.3, 0.9), (0, -0.2, 0), 0.35, 1.8, (6.0, 5.8, 6.8), fade=0.4),
        lamp((0.3, 2.4, 0.5), (0, 0, 0), 1.8, 0.5, (5.0, 5.0, 5.0), up=(0, 0, 1), fade=0.4),
    ]
    tall = round(args.wide * 0.52)  # room under the longer tail for its shade
    scene = Scene([silk, barre()])
    eye = Camera((0, -0.08, 4.4), (0, -0.2581, 0), 1.42)
    look = lambda colour, eye, wide, tall, samples, floor: expose(scene, lamps, studio, eye, wide, tall, samples, sky=daylight, tex=(np.array([*linear(colour)]),), bounces=6, floor=floor)
    # The barre with nothing on it, as tall as its picture.
    rail = expose(Scene([barre()]), lamps, studio, Camera((0, 0, 4.4), (0, 0, 0), 1.42, flat=True), args.wide, round(args.wide * 2 * BARRE / 1.42), args.samples, sky=daylight, tex=(np.zeros(3),), bounces=3)
    write(args.out / "barre.webp", picture(rail, 1.28, 0.0, shoulder=0.7), 82)
    if args.only == "barre":
        return 0
    if args.only in (None, "silk"):
        write(args.out / "silk.webp", picture(look("#ff8570", eye, args.wide, tall, args.samples, ((0, 0, 1), -0.16)), 1.28, 0.5, (0.13, 0.10, 0.34), 0.7), 86)
    if args.only == "silk":
        return 0
    # The same silk in each class's colour, close, for the menu: where it goes over the barre, because that is where it looks most like cloth.
    near = {"ballet": (-0.37, -0.085, 0.30), "tap": (-0.50, -0.135, 0.36), "jazz": (0.405, -0.095, 0.30), "swing": (0.545, -0.135, 0.36)}
    for name, colour in CLASSES.items():
        x, y, span = near[name]
        raw = look(colour, Camera((x * 0.9, y + 0.07, 2.2), (x, y, 0), span), round(args.wide * 0.24), round(args.wide * 0.27), args.samples * 4, ((0, 0, 1), -0.16))
        write(args.out / f"class-{name}.webp", picture(raw, 1.28, 0.5, (0.13, 0.10, 0.34), 0.7, wall=(0.81, 0.79, 1.0)), 84)
    if args.only is None:
        drawings(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
