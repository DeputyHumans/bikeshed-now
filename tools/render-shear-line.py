#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the parts of the built-in design Shear Line: a lock's pin, and the key it stands on (SPEC §25).

Usage:
    python3 tools/render-shear-line.py <out dir> [--pitch 96] [--samples 400] [--check]

It needs what tools/render_light.py names. The design's live piece builds its
lock from two pictures, so this script makes the parts and not the whole: one
stack, a brass key pin with a steel driver pin on it, seen in the front row of
a full lock, and one round of a key cut to a few set depths. The camera looks
straight at the row and a little down, with no perspective, so a pin looks the
same wherever it stands and may be moved up and down as it is. --check renders
the whole lock at once, to hold the assembled one against. Lengths are in the
distance from pin to pin.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit

from render_light import TAU, Camera, Mesh, Scene, add, dot, expose, film, hills, lamp, linear, mix, mul, noise, sheet, srgb, step, unit, write

GROUND = "#2b3fd6"
CUTS = (3, 1, 4, 2, 5, 3, 0, 2, 4)  # how deep each cut goes, in steps
PITCH, DEPTH, RANKS, TIP = 3.0, 0.34, 5, math.radians(24)
RADIUS, DRIVER, LINE = 0.41, 1.5, 2.0


def blade(x):
    """How high the key's edge is at `x`: flats at the bottom of the cuts, and straight slopes between them."""
    x = np.asarray(x, float)
    i = np.floor(x / PITCH).astype(int)
    n = len(CUTS)
    a, b = np.take(CUTS, i % n), np.take(CUTS, (i + 1) % n)
    t = np.clip((x / PITCH - i - 0.22) / 0.56, 0, 1)
    return -DEPTH * (a + (b - a) * t)


def turned(x, y, line, thing, seen: int = 64) -> Mesh:
    """A pin off the lathe: `line` is how far out and how high each corner of its outline is, and every corner stays sharp."""
    t = np.linspace(0, TAU, seen, endpoint=False)
    line = np.asarray(line, float)
    parts, along = [], 0.0
    for a, b in zip(line[:-1], line[1:]):
        d = b - a
        long = math.hypot(*d)
        out = np.array([-d[1], d[0]]) / long
        grid = np.stack([np.stack([x + c[0] * np.cos(t), y + c[0] * np.sin(t), np.full(seen, c[1])], -1) for c in (a, b)], 0)
        place = np.stack([np.stack([t * RADIUS, np.full(seen, along + k * long)], -1) for k in (0, 1)], 0)
        m = sheet(grid, place, thing, around=True)
        m.n = np.broadcast_to(np.stack([out[0] * np.cos(t), out[0] * np.sin(t), np.full(seen, out[1])], -1), (2, seen, 3)).reshape(-1, 3)
        parts.append(m)
        along += long
    starts = np.cumsum([0] + [len(m.p) for m in parts])
    return Mesh(np.concatenate([m.p for m in parts]), np.concatenate([m.t + k for m, k in zip(parts, starts)]), np.concatenate([m.n for m in parts]), np.concatenate([m.uv for m in parts]), thing)


def stack(x, y, foot, joint) -> list[Mesh]:
    """A brass key pin from the key's cut to its joint, coned at the foot, and the steel driver pin on it."""
    r, c = RADIUS, 0.055
    brass = turned(x, y, [(0.001, joint), (r - c, joint), (r, joint - c), (r, foot + 0.24), (r * 0.42, foot), (0.001, foot)], 1)
    top = joint + DRIVER
    steel = turned(x, y, [(0.001, top), (r - c, top), (r, top - c), (r, joint + 0.012 + c), (r - c, joint + 0.012), (0.001, joint + 0.012)], 4)
    return [brass, steel]


def flat(corners, thing: int) -> Mesh:
    p = np.asarray(corners, float)
    n = np.cross(p[1] - p[0], p[2] - p[0])
    n /= np.linalg.norm(n)
    return Mesh(p, [[0, 1, 2], [0, 2, 3]], np.repeat(n[None], 4, 0), np.array([[0, 0], [1, 0], [1, 1], [0, 1.0]]), thing)


def key(x0, x1, y0, y1, bottom) -> list[Mesh]:
    """The key: its cut edge, running back under every rank, and the milled face toward the reader."""
    x = np.unique(np.concatenate([np.linspace(x0, x1, 1400), [PITCH * (k + q) for k in range(int(x0 / PITCH) - 1, int(x1 / PITCH) + 2) for q in (0.22, 0.78)]]))
    x = x[(x >= x0) & (x <= x1)]
    z = blade(x)
    top = sheet(np.stack([np.stack([x, np.full_like(x, y), z], -1) for y in (y0, y1)], 0), np.stack([np.stack([x, np.full_like(x, y)], -1) for y in (y0, y1)], 0), 2)
    # The face: down from the cuts, into a long milled channel and out again.
    line = [(0, 0), (0, -2.02), (0.22, -2.16), (0.22, -2.62), (0, -2.76), (0, bottom)]
    faces = []
    for (d0, h0), (d1, h1) in zip(line[:-1], line[1:]):  # noqa: B905
        a = np.stack([x, np.full_like(x, y0 + d0), z if h0 == 0 else np.full_like(x, h0)], -1)
        b = np.stack([x, np.full_like(x, y0 + d1), np.full_like(x, h1)], -1)
        faces.append(sheet(np.stack([a, b], 0), np.stack([a[:, [0, 2]], b[:, [0, 2]]], 0), 3))
    return [top, *faces]


@njit
def metal(tex, thing, p, n, along, s, back, eye):
    ground = tex[0]
    if thing == 0:  # enamel on steel
        g = 0.004 * noise(p[0] * 7, p[1] * 7, 0.0, 3)
        return (ground[0], ground[1], ground[2], 0.35, 0.35, 0.04, 0.0, 0.0, 0.0, 0.0, 0.3, 0.0, 0.0, 0.0), unit(add(n, (g, g, 0.0)))
    if thing == 1:  # brass, turned: fine rings round it
        who = noise(math.floor(p[0] + 0.5) * 3.7, math.floor(p[1] + 0.5) * 5.3, 0.0, 5)
        ring = noise(s[1] * 34, who * 40, 0.0, 7) * 0.6 + noise(s[1] * 13, who * 40, 0.0, 8) * 0.4
        c = mix((0.93, 0.68, 0.30), (0.90, 0.61, 0.26), 0.5 + 0.5 * who)
        c = mul(c, 1 + 0.04 * ring)
        return (c[0], c[1], c[2], 0.17, 0.10, 0.9, 1.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.0, 0.0), unit(add(n, (0.0, 0.0, 0.022 * ring)))
    if thing == 4:  # steel, ground: its end shows the rings of the tool
        who = noise(math.floor(p[0] * 2 + 0.5) * 3.1, math.floor(p[1] + 0.5) * 5.3, 0.0, 6)
        ring = noise(s[1] * 30, who * 40, 0.0, 12)
        k = 0.74 + 0.05 * who
        return (k * 0.97, k, k * 1.05, 0.20, 0.11, 0.9, 1.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.0, 0.0), unit(add(n, mul((dot(n, (1.0, 0.0, 0.0)), dot(n, (0.0, 1.0, 0.0)), 1.0 - abs(n[2])), 0.02 * ring)))
    # Nickel silver, cut across its edge and brushed along its face.
    if thing == 2:
        g = noise(p[0] * 36, p[1] * 1.5, 0.0, 9)
        return (0.80, 0.74, 0.62, 0.26, 0.14, 0.9, 1.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.0, 0.0), unit(add(n, (0.04 * g, 0.0, 0.0)))
    g = noise(p[0] * 0.9, p[2] * 34, 0.0, 11)
    return (0.90, 0.885, 0.85, 0.16, 0.34, 0.9, 1.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.0, 0.0), unit(add(n, (0.0, 0.0, 0.05 * g)))


@njit(inline="always")
def card(turn, middle, half, soft):
    """One upright white card in the room, seen by which way it lies from the pins."""
    d = abs(((turn - middle + math.pi) % TAU) - math.pi)
    return step(half + soft, half, d)


@njit
def shop(tex, d):
    """The room the metal mirrors: a wide white card on the left, a narrow one on the right, a pale bench and dark between them."""
    turn = math.atan2(d[0], -d[1])  # 0 is toward the reader's side
    low = step(0.15, -0.75, d[2])
    k = 0.085 + 1.25 * card(turn, -0.85, 0.42, 0.45) + 0.62 * card(turn, 1.02, 0.10, 0.20) + 0.16 * card(turn, 0.25, 0.30, 0.5)
    k *= 1 - 0.35 * low
    top = step(0.25, 0.75, d[2]) * 0.80
    g = tex[0]
    return (k + top + 0.10 * low * g[0], (k + top) * 0.985 + 0.10 * low * g[1], (k + top) * 0.97 + 0.16 * low * g[2])


def lock(heights, ranks: int, reach: int) -> list[Mesh]:
    """Ranks of stacks, each foot at the height `heights` gives for its place, every joint on the line."""
    return [m for j in range(ranks) for i in range(-reach, reach + 1) for m in stack(i + 0.5 * (j % 2), j * 0.866 + 0.62, float(heights(i + 0.5 * (j % 2))), LINE)]


def look(meshes, lamps, tex, box, pitch: int, samples: int, ghost=None):
    """The part of the scene inside `box`, (left, right, foot, top) in the plane of the picture, as straight colour and cover."""
    x0, x1, low, high = box
    way = np.array([0, -math.cos(TIP), math.sin(TIP)])
    up = np.array([0, math.sin(TIP), math.cos(TIP)])
    at = np.array([(x0 + x1) / 2, 0.62, 0]) + up * (low + high) / 2
    wide, tall = round((x1 - x0) * pitch), round((high - low) * pitch)
    eye = Camera(at + way * 60, at, x1 - x0, up=(0, 0, 1), flat=True)
    raw = expose(Scene(meshes), lamps, metal, eye, wide, tall, samples, sky=shop, tex=tex, bounces=6)
    cover = np.clip(raw[..., 3:4], 0, 1)
    if ghost is not None:
        cover = np.clip(expose(Scene(ghost), lamps, metal, eye, wide, tall, 64, sky=shop, tex=tex, bounces=1)[..., 3:4], 0, 1)
    return np.concatenate([srgb(film(raw[..., :3] / np.maximum(raw[..., 3:4], 1e-5), 1.0, 0.72)), cover], -1)


def fitted(image, most: int):
    """The same picture, at most so many pixels wide. It repeats across, so its ends are blended as neighbours."""
    tall, wide = image.shape[:2]
    if wide <= most:
        return image
    k, pad = most / wide, wide // 8
    from PIL import Image
    around = np.concatenate([image[:, -pad:], image, image[:, :pad]], 1).astype(np.float32)
    box = (pad, 0, pad + wide, tall)
    return np.stack([np.asarray(Image.fromarray(around[..., c]).resize((most, round(tall * k)), Image.LANCZOS, box=box)) for c in range(image.shape[-1])], -1)


def main() -> int:
    a = argparse.ArgumentParser(prog="render-shear-line.py", description="Render the parts of the built-in design Shear Line.")
    a.add_argument("out", type=Path)
    a.add_argument("--pitch", type=int, default=96, help="pixels from pin to pin")
    a.add_argument("--samples", type=int, default=400)
    a.add_argument("--check", action="store_true", help="also render the whole lock at once")
    args = a.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    lamps = [
        lamp((-14, -22, 20), (0, 0, 1), 12, 12, (7.4, 7.2, 6.8), up=(0, 0, 1), fade=0.3),
        lamp((22, -16, 9), (0, 0, 1), 5, 20, (3.0, 3.2, 3.8), up=(0, 0, 1), fade=0.4),
    ]
    tex = (np.array(linear(GROUND)),)
    down = math.cos(TIP)
    deepest = -DEPTH * max(CUTS)
    # The stack with the longest brass, standing in a full lock on a level floor of the key's own metal.
    floor = Mesh([[-40, -2, deepest], [40, -2, deepest], [40, 20, deepest], [-40, 20, deepest]], [[0, 1, 2], [0, 2, 3]], [[0, 0, 1.0]] * 4, [[0, 0]] * 4, 2)
    box = (-0.5, 0.5, (deepest - 0.10) * down, (LINE + DRIVER) * down + 0.20)
    pin = look([*lock(lambda x: deepest, RANKS, 11), floor], lamps, tex, box, args.pitch, args.samples, ghost=stack(0, 0.62, deepest, LINE))
    write(args.out / "pin.webp", pin, 92)
    print("pin: joint", round((box[3] - LINE * down) * args.pitch, 2), "px down, foot", round((box[3] - deepest * down) * args.pitch, 2))
    # One round of the key, which repeats, with the light a lock lets in on its cut edge.
    turn = PITCH * len(CUTS)
    side = (0.0, turn, deepest * down - 0.62 * math.sin(TIP) - 1.9, RANKS * 0.866 * math.sin(TIP) + 0.3)
    bar = look(key(-turn, 2 * turn, 0.0, RANKS * 0.866 + 0.4, -5.2), lamps, tex, side, args.pitch, max(args.samples // 2, 25))
    write(args.out / "key.webp", fitted(bar, 2400), 84)
    print("key: line of the pins' feet at height 0 is", round(side[3] * args.pitch, 2), "px down")
    if args.check:
        whole = look([*lock(blade, RANKS, 16), *key(-turn, 2 * turn, 0.0, RANKS * 0.866 + 0.4, -5.2)], lamps, tex, (-13.35, 13.35, side[2], (LINE + DRIVER) * down + 1.9), args.pitch // 2, max(args.samples // 8, 25))
        write(args.out / "check.webp", whole, 84)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
