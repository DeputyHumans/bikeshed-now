#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design Vitrine: its ammonite, three specimens and the loupe's light (SPEC §25).

Usage:
    python3 tools/render-vitrine.py <out dir>

    pip install numpy==2.5.5 scipy==1.18.1 pillow==13.0.0

It writes the seven pictures in
content/designs/navigation-and-motion/vitrine/bundle/assets/. The ammonite is
worked out at twice its size, which takes most of a minute and about 11 GB of
memory. With those versions the pictures come out byte for byte.

Nothing is traced, photographed or fetched. Each object is a height, a colour
and a lamp: the height gives the surface its slope, the slope gives the lamp
something to catch, and the colour follows what made the real thing. The
ammonite's comes from how far apart the layers in a plate of nacre lie, seen at
the plate's angle; malachite's from rings that grew until they met; agate's
from bands laid on the wall of a hollow; and the wood's from its growth rings.

Every random number comes from a seed, and the order they are drawn in is part
of the picture: move a line that draws one, and what follows it changes.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

TAU = 2 * math.pi

# The lamp, up and to the left of every object, and the half-way direction between it and the reader.
LAMP = np.array([-0.46, -0.58, 0.67])

AMMONITE, SPECIMEN, DOME = 2400, 960, 760


def smooth(a, b, x):
    """0 at `a`, 1 at `b`, with no corner at either."""
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def grid(n: int, dtype=float):
    """The centre of every pixel, from -1 to 1 both ways."""
    axis = (np.arange(n, dtype=dtype) + 0.5) / n * 2 - 1
    return np.meshgrid(axis, axis)


def halfway(lamp):
    h = lamp + [0, 0, 1]
    return h / np.linalg.norm(h)


def shrink(image, size: int, by: int):
    """Average every `by` by `by` pixels into one."""
    return image.reshape(size, by, size, by, 4).mean((1, 3))


def write(path: Path, image, quality: int) -> None:
    Image.fromarray((image * 255 + 0.5).astype(np.uint8), "RGBA").save(path, quality=quality, method=6)
    print(f"{path.name}  {path.stat().st_size / 1024:.0f} KB")


class Noise:
    """Smooth random hills that repeat, one field a seed."""

    def __init__(self, cells: int, order: int, dtype=float):
        self.cells, self.order, self.dtype, self.fields = cells, order, dtype, {}

    def __call__(self, a, b, seed: int):
        if seed not in self.fields:
            self.fields[seed] = np.random.default_rng(seed).normal(0, 1, (self.cells, self.cells)).astype(self.dtype)
        at = [np.mod(a, self.cells), np.mod(b, self.cells)]
        return map_coordinates(self.fields[seed], at, order=self.order, mode="grid-wrap", output=self.dtype)


# --- the ammonite -----------------------------------------------------------


def nacre_colours():
    """The colour of light a plate of nacre sends back, for 512 wavelengths from 430 to 720 nm."""
    nm = np.linspace(380, 740, 181)

    def lobe(height, middle, left, right):
        return height * np.exp(-0.5 * ((nm - middle) / np.where(nm < middle, left, right)) ** 2)

    # The eye's response to each wavelength, as sums of lobes, and the matrix from there to linear sRGB.
    eye = np.stack([
        lobe(1.056, 599.8, 37.9, 31) + lobe(0.362, 442, 16, 26.7) - lobe(0.065, 501.1, 20.4, 26.2),
        lobe(0.821, 568.8, 46.9, 40.5) + lobe(0.286, 530.9, 16.3, 31.1),
        lobe(1.217, 437, 11.8, 36) + lobe(0.681, 459, 26, 13.8),
    ])
    to_rgb = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.204, 1.057]])
    peaks = np.linspace(430, 720, 512)
    table = np.stack([to_rgb @ (eye * np.exp(-0.5 * ((nm - p) / 21) ** 2)).sum(1) for p in peaks])
    table = np.clip(table + 0.035 * table.max(), 0, None)
    table /= (table @ [0.35, 0.5, 0.15])[:, None] ** 0.72
    return (table / table.max()).astype(np.float32)


def ammonite(out: Path, size: int = AMMONITE, by: int = 2) -> None:
    f32 = np.float32
    n = size * by
    noise = Noise(256, 2, f32)
    X, Y = grid(n, f32)
    rho, phi = np.hypot(X, Y) + 1e-6, np.arctan2(Y, X)

    # The spiral: `t` is how far round the shell a point lies, `u` how far across its turn, inner edge to outer.
    growth, mouth, radius = math.log(1.98) / TAU, 8.1 * math.pi, 0.955
    turns = np.log(rho / radius) / growth + mouth
    t = phi + TAU * np.ceil((turns - phi) / TAU)
    outer = radius * np.exp(growth * (t - mouth))
    inner = outer / 1.98
    width = outer - inner
    u = np.clip((rho - inner) / width, 0, 1)
    q = np.log(rho / outer)

    # The mouth, turned a little toward the reader: the near lip, the far one, and the hollow between them.
    opening = 0.12 * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 2.2, 0, 1))
    middle = mouth - 0.08 + 0.05 * u
    lip, far_lip = middle - opening, middle + opening
    inside = (t < far_lip) & (t > mouth - 6.6 * TAU)
    hollow = inside & (t >= lip)

    # The relief: a tube, ribs that sweep forward and fork, a node at each fork, growth lines, and a collar at the lip.
    across = 2 * u - 1
    body = np.sqrt(np.clip(1 - np.abs(across) ** 2.5, 0, 1))
    swept = t - 0.5 * u ** 2 + 0.12 * np.sin(math.pi * u)
    uneven = 0.55 * noise(t * 2.1, t * 0 + 7, 3)
    ribs = 34
    forked = smooth(0.4, 0.6, u)
    whole, split = 0.5 + 0.5 * np.cos(ribs * swept + uneven), 0.5 + 0.5 * np.cos(2 * ribs * swept + 2 * uneven)
    rib = whole ** 1.5 * (1 - forked) + split ** 1.4 * forked * 0.8
    height = width * (0.4 * body + 0.05 * rib * np.sqrt(body) + 0.035 * whole ** 4 * np.exp(-((u - 0.48) / 0.07) ** 2))
    height += width * 0.0007 * np.cos(ribs * 15 * swept + 3 * noise(t * 9, u * 5, 5)) * body
    height += width * 0.002 * noise(t * 26, q * 26, 8)
    past = np.clip(lip - t, 0, 9)
    collar = 0.07 * np.exp(-((past - 0.03) / 0.026) ** 2) - 0.045 * np.exp(-((past - 0.1) / 0.026) ** 2)
    height += width * collar * np.sqrt(body)

    def mosaic(cell: float, seed: int, warp: float):
        """Plates of nacre: how far each point is from the edge of its plate, and which plate that is."""
        draw = np.random.default_rng(seed)
        along, over = np.arange(mouth - 6.7 * TAU, mouth + 0.3, cell), np.arange(-0.95, 0.12, cell)
        middles = np.stack(np.meshgrid(along, over), -1).reshape(-1, 2)
        middles = middles + draw.uniform(-0.46, 0.46, (len(along) * len(over), 2)) * cell
        at = np.stack([
            (t + warp * noise(t * 8, q * 8, seed + 1))[inside],
            (q + warp * noise(t * 8, q * 8, seed + 2))[inside],
        ], -1)
        away, which = cKDTree(middles).query(at, k=2, workers=-1)
        apart = np.linalg.norm(middles[which[:, 0]] - middles[which[:, 1]], axis=1)
        edge, plate = np.full(X.shape, 1, f32), np.zeros(X.shape, np.int32)
        edge[inside] = (away[:, 1] ** 2 - away[:, 0] ** 2) / (2 * apart + 1e-9)
        plate[inside] = which[:, 0]
        return edge, plate, len(middles), draw

    edge1, plate1, count1, draw1 = mosaic(0.078, 11, 0.034)
    edge2, plate2, count2, draw2 = mosaic(0.021, 21, 0.009)
    pixel = 2 / n / rho  # one pixel, in the mosaic's own scale
    crack1 = np.exp(-(edge1 / np.maximum(0.0013, 0.7 * pixel)) ** 2)
    crack1 = crack1 * (0.12 + 0.88 * smooth(-0.6, 1, noise(t * 2.2, q * 4, 33)))
    crack2 = np.exp(-(edge2 / np.maximum(0.0009, 0.6 * pixel)) ** 2) * 0.5 * smooth(-0.3, 0.7, noise(t * 3, q * 5, 31))
    height -= width * (0.008 * crack1 + 0.003 * crack2)

    # The surface's slope, with each plate tilted a little its own way.
    gy, gx = np.gradient(height, 2 / n)
    tilt1 = draw1.normal(0, 0.12, (count1, 2)).astype(f32)
    tilt2 = draw2.normal(0, 0.05, (count2, 2)).astype(f32)
    nx = -np.clip(gx, -5, 5) + tilt1[plate1, 0] + tilt2[plate2, 0]
    ny = -np.clip(gy, -5, 5) + tilt1[plate1, 1] + tilt2[plate2, 1]
    nz = 1 / np.sqrt(nx * nx + ny * ny + 1)
    nx *= nz
    ny *= nz
    del gx, gy, height

    lamp = LAMP / np.linalg.norm(LAMP)
    half = halfway(lamp)
    facing = np.clip(nx * lamp[0] + ny * lamp[1] + nz * lamp[2], 0, 1)
    shine = np.clip(nx * half[0] + ny * half[1] + nz * half[2], 0, 1)

    # Which wavelength each plate sends back: its own spacing, shorter the more it is tilted.
    own1, own2 = draw1.normal(0, 1, count1).astype(f32)[plate1], draw2.normal(0, 1, count2).astype(f32)[plate2]
    flow = 0.62 * np.sin(t * 0.83 + 2.2) + 0.5 * noise(t * 0.7, q * 1.3 + 3, 41) + 0.07 * noise(t * 4, q * 6, 43)
    flow = flow + 0.5 * (u - 0.5) + 0.1 * own1
    wave = 528 + 112 * smooth(-0.62, 0.62, flow) + 7 * own1 + 4 * own2
    wave = wave * (1 - 0.5 * (1 - np.sqrt(1 - (1 - shine ** 2) / 1.6 ** 2)))
    lit = nacre_colours()[np.clip((wave - 430) / 290 * 511, 0, 511).astype(np.int32)]
    slope = np.clip(-np.sign(across) * np.abs(across) ** 1.5 / np.maximum(body, 0.22), -3, 3)
    round_ = np.clip((-slope * (X * lamp[0] + Y * lamp[1]) / rho + lamp[2]) / np.sqrt(1 + slope * slope), 0, 1)
    strength = np.clip(0.9 + 0.13 * own1 + 0.1 * own2, 0.45, 1.3) * (0.1 + 1.25 * shine ** 5 + 0.25 * facing)
    strength = strength * (0.42 + 0.78 * round_)
    stone = np.array([0.16, 0.075, 0.032], f32) * (1 + 0.3 * noise(t * 20, q * 20, 51))[..., None]
    colour = lit * strength[..., None] + stone * (0.15 + 0.9 * facing)[..., None]

    # The sutures: frilled seams between the chambers, none of them in the last chamber, where the animal lived.
    chamber = TAU / 21
    bent = u + 0.012 * np.sin(TAU * 2.6 * t + 9 * u)
    swing = np.sin(TAU * (2.1 * bent + 0.1))
    frill = 0.34 * swing + 0.17 * np.abs(np.sin(math.pi * 6.3 * bent + 0.4)) ** 0.7 * np.sign(swing + 0.2)
    frill = frill + 0.06 * np.abs(np.sin(math.pi * 17 * bent)) ** 0.7
    count = (t + chamber * 0.62 * frill) / chamber
    a, b = np.gradient(count)
    away = np.abs(count - np.round(count)) / np.maximum(np.sqrt(a * a + b * b), 1e-6)
    line = np.maximum(width * n / 2 * 0.0062, 0.8)
    old = smooth(mouth - 1.5, mouth - 1.9, t)
    suture = np.exp(-(away / line) ** 4) * old * smooth(0, 0.05, u) * smooth(1, 0.96, u)
    halo = np.exp(-((away - 1.9 * line) / (0.7 * line)) ** 2) * old * 0.3
    colour = colour * (1 - 0.9 * suture)[..., None] * (1 + halo)[..., None]
    colour = colour * (1 - 0.62 * crack1)[..., None] * (1 - 0.42 * crack2)[..., None]

    # The polish: a window's light along the crown, and dark where one turn sits on the next.
    rx, ry = 2 * nz * nx, 2 * nz * ny
    window = smooth(0.2, 0.1, np.abs(rx + 0.5)) * smooth(0.34, 0.16, np.abs(ry + 0.56))
    gloss = 0.3 * window * facing + 0.34 * shine ** 60
    gloss = gloss + 0.12 * smooth(0.25, 0.05, np.abs(rx - 0.62)) * smooth(0.5, 0.2, np.abs(ry - 0.5))
    gloss = gloss * (1 - 0.8 * suture) * (1 - 0.6 * crack1)
    colour += gloss[..., None] * (0.45 * np.array([1, 0.965, 0.88], f32) + 0.9 * lit)
    dark = (0.1 + 0.9 * smooth(0, 0.2, u)) * (0.35 + 0.65 * smooth(1, 0.93, u))
    dark = dark * (0.35 + 0.65 * smooth(0, 0.16, np.where(u > 0, rho / 0.12, 0)))
    colour *= dark[..., None]

    # Inside the mouth: shadow, then the far wall coming up into the lamp, and the shell's own thickness round the edge.
    deep = np.clip((t - lip) / np.maximum(2 * opening, 1e-4), 0, 1)
    wall = lit * (0.015 + 0.36 * deep ** 2.2 * smooth(0.1, 0.8, u))[..., None]
    wall = wall + stone * (0.04 + 0.3 * deep ** 2)[..., None]
    rim = (0.2 + 0.8 * u) * np.exp(-((t - lip) / 0.005) ** 2)
    rim = rim + 0.5 * smooth(0.1, 0.9, u) * np.exp(-((far_lip - t) / 0.006) ** 2)
    wall = wall + rim[..., None] * np.array([0.42, 0.37, 0.27], f32)
    colour = np.where(hollow[..., None], wall, colour)

    # Down to size, then a film curve.
    cover = inside.astype(f32)[..., None]
    image = shrink(np.concatenate([colour * cover, cover], -1).astype(f32), size, by)
    alpha = np.clip(image[..., 3:], 0, 1)
    c = np.clip(image[..., :3] / np.maximum(alpha, 1e-4), 0, None) * 1.45
    c = np.clip(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0, 1)
    c = np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)

    # The same picture small, dark and out of focus, for the frosted middle of the glass.
    soft = np.concatenate([c * alpha, alpha], -1)
    soft = np.stack([gaussian_filter(soft[..., k], 26 * size / 1900) for k in range(4)], -1)
    step = size // 237
    soft = soft[step // 2::step, step // 2::step]
    soft = np.concatenate([soft[..., :3] / np.clip(soft[..., 3:], 1e-3, 1) * 0.34, soft[..., 3:]], -1)
    write(out / "ammonite-soft.webp", np.clip(soft, 0, 1), 90)
    write(out / "ammonite.webp", np.concatenate([c, alpha], -1), 82)


# --- three polished slabs ---------------------------------------------------


class Slab:
    """A sawn and polished slab: a rounded outline with a broken edge, and the lamp over it."""

    def __init__(self, size: int):
        self.size, self.n = size, size * 2
        self.X, self.Y = grid(self.n)
        self.noise = Noise(128, 3)

    def hills(self, a, b, seed: int, octaves: int = 4):
        return sum(self.noise(a * 2 ** k, b * 2 ** k, seed + k) / 2 ** k for k in range(octaves)) / 1.6

    def stripes(self, x, seed: int, octaves: int = 4):
        """Bands across one direction, uneven in width and in tone."""
        return sum(self.noise(x * 2 ** k, x * 0 + 3.3 * k, seed + k) / 1.7 ** k for k in range(octaves)) / 1.7

    def outline(self, seed: int, wide: float, tall: float, rough: float):
        """Which pixels the slab covers, and how far each is from its edge."""
        a = np.arctan2(self.Y / tall, self.X / wide)
        edge = 1 + rough * self.noise(np.cos(a) * 1.3 + 9, np.sin(a) * 1.3 + 9, seed)
        edge = edge + rough * 0.3 * self.noise(np.cos(a) * 5 + 9, np.sin(a) * 5 + 9, seed + 1)
        covered = np.hypot(self.X / wide, self.Y / tall) < 0.9 * edge
        return covered, distance_transform_edt(covered) / (self.n / 2)

    def finish(self, path: Path, colour, covered, depth, relief, sparkle=0) -> None:
        bevel = gaussian_filter(smooth(0, 0.045, depth), self.n / 480)  # a distance in whole pixels has steps the lamp would catch
        gy, gx = np.gradient(relief + 0.03 * bevel, 2 / self.n)
        nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
        nx, ny = -gx * nz, -gy * nz
        half = halfway(LAMP)
        facing = np.clip(nx * LAMP[0] + ny * LAMP[1] + nz * LAMP[2], 0, 1)
        shine = np.clip(nx * half[0] + ny * half[1] + nz * half[2], 0, 1)
        c = colour * (0.3 + 1.05 * facing)[..., None]
        c = c + (0.9 * shine ** 60 * smooth(0.05, 0, depth) + sparkle)[..., None] * np.array([1, 0.985, 0.94])
        c *= (0.45 + 0.55 * smooth(0, 0.02, depth))[..., None]
        image = shrink(np.concatenate([c * covered[..., None], covered[..., None]], -1), self.size, 2)
        alpha = image[..., 3:]
        c = np.clip(image[..., :3] / np.maximum(alpha, 1e-4), 0, None)
        c = np.clip(c * (2.2 * c + 0.25) / (c * (2.1 * c + 0.62) + 0.13), 0, 1) ** (1 / 2.2)
        write(path, np.concatenate([c, alpha], -1), 84)


def ramp(x, stops: list[tuple[float, str]]):
    """A colour for each number, in linear light, between the stops named."""
    at = [s[0] for s in stops]
    rgb = np.array([[int(s[1][i:i + 2], 16) / 255 for i in (1, 3, 5)] for s in stops]) ** 2.2
    return np.stack([np.interp(x, at, rgb[:, k]) for k in range(3)], -1)


def malachite(out: Path, slab: Slab, draw) -> None:
    """Crusts that grew outward from many points at once, band on band, until they met."""
    X, Y = slab.X, slab.Y
    covered, depth = slab.outline(5, 0.96, 0.84, 0.07)
    starts = draw.uniform(-1.05, 1.05, (34, 2))
    starts = starts[[all(np.hypot(*(p - q)) > 0.27 for q in starts[:i]) for i, p in enumerate(starts)]]
    x = X + 0.05 * slab.hills(X * 3 + 20, Y * 3 + 20, 60)
    y = Y + 0.05 * slab.hills(X * 3 + 50, Y * 3 + 20, 64)
    speed = draw.uniform(0.75, 1.3, len(starts))
    away = np.stack([np.hypot(x - p[0], y - p[1]) / k for p, k in zip(starts, speed)])
    nearest, away = away.argmin(0), np.sort(away, 0)
    r = away[0] + 0.012 * slab.hills(X * 9 + 30, Y * 9 + 30, 70)
    tone = 0.5 + 0.34 * slab.stripes(r * 26 + nearest * 7.7, 80, 4) + 0.16 * slab.stripes(r * 120 + nearest * 3.1, 90, 2)
    tone = tone - 0.3 * np.exp(-((away[1] - away[0]) / 0.012) ** 2) - 0.2 * smooth(0.05, 0, r)
    fibre = slab.noise(np.arctan2(y - starts[nearest, 1], x - starts[nearest, 0]) * 40, r * 5, 97) * 0.035
    greens = [(0, "#02221a"), (0.28, "#045039"), (0.5, "#0b8a5c"), (0.7, "#3fbd85"), (0.88, "#9be4bd"), (1, "#d8f7e2")]
    slab.finish(out / "malachite.webp", ramp(np.clip(tone + fibre, 0, 1), greens), covered, depth, 0.004 * tone)


def agate(out: Path, slab: Slab, draw) -> None:
    """Bands laid down on the wall of a hollow, one after another, and quartz in what was left."""
    X, Y, n = slab.X, slab.Y, slab.n
    covered, depth = slab.outline(23, 0.95, 0.86, 0.1)
    wall = gaussian_filter(depth, n / 160) + 0.012 * slab.hills(X * 4 + 9, Y * 4 + 9, 110)
    bands = slab.stripes(wall * 34 + 2, 120, 5)
    tone = np.clip(0.52 + 0.3 * bands + 0.1 * slab.stripes(wall * 190, 130, 2), 0, 1)
    colour = ramp(tone, [
        (0, "#3a1410"), (0.2, "#8c3318"), (0.36, "#d7793a"), (0.5, "#f0d3b0"),
        (0.62, "#f7f3ea"), (0.78, "#8fb0bd"), (1, "#2b4a5c"),
    ])
    rind = smooth(0.05, 0.02, wall)
    skin = ramp(np.clip(0.5 + 0.3 * slab.hills(X * 14, Y * 14, 140), 0, 1), [(0, "#20130e"), (1, "#6b4a36")])
    colour = colour * (1 - rind)[..., None] + skin * rind[..., None]

    core = smooth(0.45, 0.462, wall + 0.02 * slab.noise(X * 9 + 4, Y * 9 + 4, 150))
    middles = draw.uniform(-1, 1, (4200, 2))
    away, which = cKDTree(middles).query(np.stack([X.ravel(), Y.ravel()], -1), k=2, workers=-1)
    which, edge = which[:, 0].reshape(n, n), (away[:, 1] - away[:, 0]).reshape(n, n)
    own, tilt = draw.uniform(0, 1, len(middles))[which], draw.normal(0, 1, (len(middles), 2))[which]
    # Each crystal is a point seen nearly from above: six faces that meet at a tip a little off its middle.
    px, py = X - middles[which, 0] - 0.005 * tilt[..., 0], Y - middles[which, 1] - 0.005 * tilt[..., 1]
    turn = (np.arctan2(py, px) - own * TAU) / (TAU / 6)
    side = (np.floor(turn) + 0.5) * TAU / 6 + own * TAU
    fx, fy = 0.62 * np.cos(side) + 0.12 * tilt[..., 0], 0.62 * np.sin(side) + 0.12 * tilt[..., 1]
    face = np.clip((fx * LAMP[0] + fy * LAMP[1] + LAMP[2]) / np.sqrt(fx * fx + fy * fy + 1), 0, 1)
    ridge = np.abs(turn - np.round(turn)) * np.hypot(px, py)
    quartz = ramp(np.clip(0.04 + 0.86 * face ** 1.5 + 0.1 * slab.noise(X * 60, Y * 60, 151), 0, 1), [
        (0, "#34424e"), (0.3, "#7c8e9b"), (0.6, "#bccad1"), (0.82, "#e9f0f1"), (1, "#ffffff"),
    ])
    quartz = quartz * (1 + 0.35 * np.exp(-(ridge / 0.0011) ** 2) * face)[..., None]
    quartz = quartz * (0.28 + 0.72 * smooth(0, 0.009, edge))[..., None] * (0.46 + 0.54 * smooth(0.75, 0.46, wall))[..., None]
    colour = colour * (1 - core)[..., None] + quartz * core[..., None]
    sparkle = core * smooth(0.93, 0.99, face) * smooth(0.004, 0.012, edge) * own * 0.55
    slab.finish(out / "agate.webp", colour, covered, depth, 0.002 * bands - 0.02 * core, sparkle)


def petrified_wood(out: Path, slab: Slab, draw) -> None:
    """A trunk's rings, cell by cell turned to stone, and the cracks filled with quartz."""
    X, Y, noise = slab.X, slab.Y, slab.noise
    covered, depth = slab.outline(41, 0.95, 0.9, 0.06)
    cx, cy = X + 0.13, Y - 0.08
    a = np.arctan2(cy, cx)
    r = np.hypot(cx, cy) * (1 + 0.05 * noise(np.cos(a) * 1.5 + 5, np.sin(a) * 1.5 + 5, 160))
    r = r + 0.008 * slab.hills(X * 8, Y * 8, 170)
    ring = slab.stripes(r * 46, 180, 2)
    season = np.mod(r * 34 + 0.32 * slab.stripes(r * 12, 185, 1), 1)
    year = 1 - smooth(0.35, 0.95, season) ** 2 * smooth(1, 0.97, season)  # darker through the summer, then winter at a line
    x = X + 0.03 * slab.hills(X * 11 + 3, Y * 11 + 3, 191)
    y = Y + 0.03 * slab.hills(X * 11 + 31, Y * 11 + 3, 196)
    iron = 1.5 * slab.hills(x * 2.1 + 7, y * 2.1 + 7, 190, 6) + 0.5 * slab.stripes(r * 15, 195, 3)
    iron = iron + 0.22 * noise(a * 5, r * 9, 205) - 0.5 * smooth(0.35, 0, r)
    c = ramp(np.clip(0.5 + 0.3 * np.tanh(iron * 1.5) + 0.13 * iron, 0, 1), [
        (0, "#34101c"), (0.2, "#7c2019"), (0.36, "#b23a1c"), (0.5, "#cf6c26"),
        (0.62, "#dfa24a"), (0.76, "#ecd7ac"), (0.9, "#f2ead8"), (1, "#8f9aa6"),
    ])
    grain = 0.06 * noise(a * 90, r * 10, 200) + 0.09 * noise(a * 150, r * 70, 206) * smooth(0.04, 0.2, r)
    grain = grain + 0.08 * noise(a * 330, r * 190, 207) * smooth(0.12, 0.4, r)
    c *= (0.5 + 0.42 * year + 0.13 * ring + grain)[..., None]
    bark = smooth(0.07, 0.03, depth + 0.012 * noise(a * 14, r * 3, 210))
    plates = 0.5 + 0.16 * noise(a * 30, r * 70, 220) + 0.14 * noise(a * 120, r * 110, 221)
    rough = ramp(np.clip(plates, 0, 1), [(0, "#1d130e"), (0.5, "#402c21"), (1, "#72563f")])
    c = c * (1 - bark)[..., None] + rough * bark[..., None]

    crack = np.full(X.shape, 9.0)
    for j in range(9):
        towards = j * TAU / 9 + draw.normal(0, 0.2)
        towards = towards + 0.1 * noise(r * 2 + j * 5, r * 0 + j, 230) + 0.012 * noise(r * 22 + j, r * 0, 240)
        wide = 0.0008 + 0.0055 * np.clip(r - 0.2, 0, 1) * (1 + 0.5 * noise(r * 14, r * 0 + j, 250))
        away = np.abs(np.mod(a - towards + math.pi, TAU) - math.pi) * r / wide
        crack = np.minimum(crack, np.where(r > draw.uniform(0.1, 0.5), away, 9))
    vein = np.exp(-crack ** 2)
    c = c * (1 - 0.86 * vein)[..., None]
    c = c + np.array([0.5, 0.46, 0.4]) * (np.exp(-(crack * 2.6) ** 2) * smooth(0.45, 0.75, r) * 0.55)[..., None]
    c *= (1 + 0.16 * np.exp(-((crack - 2.2) / 0.7) ** 2))[..., None]
    c *= (0.9 + 0.2 * smooth(-1, 1, noise(a * 60, r * 2, 260)))[..., None]
    c = c * (1 - 0.7 * smooth(0.05, 0.02, r))[..., None]
    slab.finish(out / "petrified-wood.webp", c, covered, depth, 0.0015 * year + 0.003 * vein)


# --- the loupe --------------------------------------------------------------


def loupe(out: Path, size: int = DOME) -> None:
    """The light on a glass dome and the shadow under it, each a picture laid over or under the moving glass."""
    X, Y = grid(size * 3)

    def layer(name: str, dark, light, tint) -> None:
        alpha = np.clip(dark + light, 0, 1)
        c = np.clip(light[..., None] * np.array(tint) / np.maximum(alpha, 1e-4)[..., None], 0, 1)
        image = shrink(np.concatenate([c * alpha[..., None], alpha[..., None]], -1), size, 3)
        image[..., :3] /= np.maximum(image[..., 3:], 1e-4)
        write(out / name, np.clip(image, 0, 1), 92)

    e, angle = np.hypot(X, Y), np.arctan2(Y, X)

    def from_angle(a):
        return np.abs(np.mod(angle - a + math.pi, TAU) - math.pi)

    glass = smooth(1, 0.994, e)
    turn = from_angle(-2.42)
    lamp = smooth(0.056, 0.03, np.abs(e - 0.74 + 0.02 * turn)) * smooth(0.66, 0.25, turn)
    second = smooth(0.018, 0.008, np.abs(e - 0.845)) * smooth(0.5, 0.1, turn)
    far = smooth(0.03, 0.006, np.abs(e - 0.82)) * smooth(0.5, 0.1, from_angle(0.72))
    crescent = smooth(0.74, 0.95, e) * smooth(1, 0.955, e) * np.clip(np.cos(angle - 0.86), 0, 1) ** 5
    rim = np.exp(-((e - 0.986) / 0.0055) ** 2) * (0.12 + 0.88 * np.abs(np.cos(angle + 2.42)) ** 1.5)
    sheen = 0.07 * smooth(0.95, 0.1, np.hypot(X + 0.3, Y + 0.42))
    light = 0.82 * lamp + 0.3 * second + 0.2 * far + 0.34 * crescent + 0.7 * rim + sheen
    layer("dome-light.webp", glass * 0.62 * smooth(0.87, 1, e) * (1 - 0.5 * crescent), glass * light, (1, 0.985, 0.94))

    # The shadow falls away from the lamp, and the dome gathers some of the light into its far side.
    X, Y = X * 1.5, Y * 1.5
    r = np.hypot(X - 0.24, Y - 0.32)
    beyond = np.clip(((X - 0.24) * 0.62 + (Y - 0.32) * 0.78) / (r + 1e-6), 0, 1)
    spot = np.exp(-((r - 0.8) / 0.085) ** 2) * beyond ** 5
    layer("dome-shadow.webp", 0.66 * smooth(1.18, 0.66, r) * (1 - 0.6 * spot), 0.05 * spot, (1, 0.86, 0.62))


def main() -> int:
    p = argparse.ArgumentParser(prog="render-vitrine.py", description="Render the pictures of the built-in design Vitrine.")
    p.add_argument("out", type=Path, help="the folder to write the seven pictures into")
    out = p.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    loupe(out)
    slab, draw = Slab(SPECIMEN), np.random.default_rng(8)
    for specimen in (malachite, agate, petrified_wood):
        specimen(out, slab, draw)
    ammonite(out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
