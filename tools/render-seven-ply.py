#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Render the pictures of the built-in design Seven Ply: the sanded edge of a skateboard deck, very close (SPEC §25).

Usage:
    python3 tools/render-seven-ply.py <out dir> [--wide 2400] [--samples 256] [--only deck|grain|drawings]

It writes the edge (deck.webp), a sheet of plain maple to stain in a stylesheet
(grain.webp and grain-up.webp) and the design's pattern. It needs what
tools/render_light.py names. Lengths are in millimetres.

A deck is seven sheets of maple, some of them dyed through. Five run the length
of the board and two run across it, so along the edge some sheets show long
fibres and others show them end on, as rows of open pores. Sanding the edge
round cuts through all seven.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import numpy as np
from numba import njit, prange

from PIL import Image

from render_light import Camera, Mesh, Scene, add, draw, expose, hills, lamp, linear, mix, mul, noise, picture, scatter, sheet, step, unit, write

# From the top down: the colour of each sheet, and whether its grain runs across the board.
PLIES = [("#efd2a2", 0), ("#d5341f", 0), ("#f1b51c", 1), ("#e9cfa2", 0), ("#1b6fa8", 1), ("#12a08a", 0), ("#efd2a2", 0)]
THICK = 11.2
# The dyes as the stylesheets name them, in the order of the cells of sheets.webp.
DYES = {"plain": "#efd2a2", "red": "#d5341f", "yellow": "#f1b51c", "blue": "#1b6fa8", "teal": "#12a08a"}


def deck(across: int = 700, along: int = 2400) -> list[Mesh]:
    """A length of the deck's side, from a little way in on top, round the sanded edge, to a little way in beneath."""
    x = np.linspace(-95, 95, along)
    half, reach, r = THICK / 2, 260.0, 4.9
    flat = half - r
    s = np.concatenate([np.linspace(-reach, 0, across // 3, endpoint=False), np.linspace(0, 1, across // 3, endpoint=False) * 1.0, np.linspace(0, reach, across // 3 + 1)])
    third = across // 3
    y, z = np.empty(len(s)), np.empty(len(s))
    y[:third], z[:third] = s[:third] - r, half  # the top, in from the edge
    a = np.linspace(0, math.pi, third)
    y[third:2 * third] = -r + r * np.sin(a) ** 0.92
    z[third:2 * third] = np.where(a < math.pi / 2, flat + r * np.cos(a), -flat + r * np.cos(a))
    y[2 * third:], z[2 * third:] = -r - s[2 * third:], -half
    Y = np.broadcast_to(y[:, None], (len(y), along)).copy()
    Z = np.broadcast_to(z[:, None], Y.shape).copy()
    X = np.broadcast_to(x, Y.shape).copy()
    through = Z.copy()  # which sheet this is: how far through the board, before it is bent
    # The board bends a little up toward its nose, and the side curves in with it.
    Y -= 0.0019 * (X + 20) ** 2 * np.where(X > -20, 1, 0.15)
    Z += 0.00055 * np.clip(X + 10, 0, None) ** 2
    Z += 0.0016 * np.clip(-Y - 5, 0, 40) ** 2 * 0.5  # the concave
    return [sheet(np.stack([X, Y, Z], -1), np.stack([X, through], -1), 0)]


@njit
def wood(tex, thing, p, n, along, s, back, eye):
    plies = tex[0]
    x, w = s[0], s[1]
    y = p[1]
    count = len(plies)
    thick = 11.2 / count
    # Pressed veneers are never quite even.
    w2 = w + 0.10 * noise(x * 0.035, y * 0.05, 0.0, 3) + 0.035 * noise(x * 0.3, y * 0.3, 0.0, 5)
    at = (5.6 - w2) / thick
    at = min(max(at, 0.0), count - 1e-6)
    i = int(at)
    inside = at - i
    c = (plies[i, 0], plies[i, 1], plies[i, 2])
    crossed = plies[i, 3] > 0.5
    seed = 100 + 31 * i
    facing = abs(n[2])  # 1 on the faces, 0 on the edge
    z = w2
    if crossed:
        # End grain: the open ends of the pores, in drifts that follow the year.
        u, v = x, z + 0.2 * y
        ring = 0.5 + 0.5 * math.sin((x + 2.0 * noise(x * 0.1, z * 0.4, 0.0, seed)) * 1.9 + z * 0.8)
        pore = 0.0
        for size, many, key in ((0.17, 0.34, 1), (0.10, 0.40, 2)):
            gx, gz = math.floor(u / size), math.floor(v / size)
            for dx in range(-1, 2):
                for dz in range(-1, 2):
                    a, b = int(gx) + dx, int(gz) + dz
                    if scatter(a, b, i, seed + key) < many * (0.35 + 0.65 * ring):
                        cx, cz = (a + 0.5 + 0.6 * (scatter(a, b, i, seed + key + 3) - 0.5)) * size, (b + 0.5 + 0.6 * (scatter(a, b, i, seed + key + 5) - 0.5)) * size
                        r = size * (0.16 + 0.16 * scatter(a, b, i, seed + key + 7))
                        d = math.hypot(u - cx, v - cz)
                        pore = max(pore, step(r * 1.25, r * 0.7, d))
        tone = 0.80 + 0.10 * ring + 0.10 * hills(x * 2.2, z * 5, 0.0, seed + 9, 3)
        tone *= 1 - 0.55 * pore
        relief = -0.030 * pore + 0.006 * hills(x * 9, z * 9, 0.0, seed + 11, 2)
        rough = 0.50
    else:
        # Long grain: fibres drawn out along the board, and short dark flecks.
        wave = 0.5 * noise(x * 0.03, y * 0.12, z * 0.3, seed + 1)
        v = z * 1.0 + y * 0.9 + wave
        fibre = hills(x * 0.10, v * 9.0, 0.0, seed + 2, 4)
        fine = noise(x * 0.5, v * 46.0, 0.0, seed + 4)
        figure = noise(x * 0.16 + 1.3 * noise(x * 0.05, v * 0.5, 0.0, seed + 6), v * 0.35, 0.0, seed + 5)
        a, b = math.floor(x / 2.4), math.floor(v / 0.13)
        fleck = 0.0
        if scatter(int(a), int(b), i, seed + 7) < 0.10:
            fu, fv = x / 2.4 - a - 0.5, v / 0.13 - b - 0.5
            fleck = step(1.0, 0.5, math.hypot(fu / 0.46, fv / 0.20))
        tone = 0.97 + 0.15 * fibre + 0.08 * fine + 0.05 * figure - 0.26 * fleck
        # Where a sheet was peeled along the year's rings, they show as long brown lines that open and close.
        year = (y * 0.36 + 2.6 * noise(x * 0.013, y * 0.045, 0.0, seed + 15) + 0.5 * noise(x * 0.05, y * 0.2, 0.0, seed + 17)) * facing
        late = year - math.floor(year)
        tone -= facing * (0.17 * step(0.55, 0.97, late) * step(1.0, 0.985, late) + 0.05 * fibre)
        relief = 0.010 * fibre + 0.006 * fine - 0.016 * fleck
        rough = 0.44
    # Dye lies unevenly, and deeper where the wood was open.
    tone *= 1 + 0.06 * hills(x * 0.09, z * 1.3, y * 0.1, seed + 13, 3)
    c = mul(c, max(tone, 0.1))
    # The glue between two sheets: thin, dark and a little proud.
    near = min(inside, 1 - inside) * thick if 0.0 < at < count - 1e-3 else 1.0
    if (i == 0 and inside < 0.5) or (i == count - 1 and inside > 0.5):
        near = 1.0
    glue = step(0.055, 0.015, near + 0.012 * noise(x * 1.7, 0.0, i * 3.0, 91))
    c = mix(c, (0.10, 0.055, 0.025), 0.72 * glue)
    relief += 0.010 * glue
    rough = rough - 0.12 * glue
    # The sander's own marks, along the edge.
    scratch = noise(x * 0.35, w * 34.0, 0.0, 95) * (1 - facing)
    # Bend the surface by how fast the relief changes, felt from the neighbouring pixel by the caller's grain.
    lean = 0.16 * scratch + (0.22 * noise(x * 12, w * 30, 0.0, 97) if crossed else 0.10 * noise(x * 0.7, w * 60, 0.0, 98))
    t = (0.0, -n[2], n[1])
    bent = unit(add(n, mul(t, lean * 0.35 - relief * 2.0)))
    return (c[0], c[1], c[2], rough * 0.8, rough, 0.045, 0.0, 0.0, 0.35, 0.0, 0.30, 0.0, 0.0, 0.0), bent


@njit
def shop(tex, d):
    k = 0.14 + 0.30 * max(d[2], 0.0) + 0.10 * max(d[1], 0.0)
    return (k * 1.02, k, k * 0.97)


@njit(parallel=True)
def maple(wide, tall, inch):
    """How light a sheet of sliced maple is at each place, 1 where it is palest. Its grain runs across the picture."""
    out = np.empty((tall, wide))
    for j in prange(tall):
        for i in range(wide):
            x, y = i / inch, j / inch
            # The log was sliced near its middle, so the years open into long tongues, close together at the sides
            bend = 0.50 * noise(x * 0.09, y * 0.20, 0.0, 41) + 0.10 * noise(x * 0.30, y * 0.9, 0.0, 43) + 0.02 * noise(x * 1.3, y * 3.0, 0.0, 45)
            off = y - 4.7 + 0.7 * noise(x * 0.06, 0.0, 0.0, 47)
            year = 0.34 * off * off + 0.17 * x + 1.3 * bend + 40
            late = year - math.floor(year)
            which = int(math.floor(year))
            dark = (0.4 + 0.6 * scatter(which, 3, 0, 49)) * step(0.25, 0.90, late) * step(1.0, 0.92, late)
            fibre = hills(x * 0.9, y * 17.0, 0.0, 51, 3)
            fine = noise(x * 2.2, y * 60.0, 0.0, 53)
            cloud = noise(x * 0.35, y * 0.7, 0.0, 55)
            fleck = 0.0
            a, b = math.floor(x / 0.34), math.floor(y / 0.05)
            if scatter(int(a), int(b), 0, 57) < 0.06:
                fleck = step(1.0, 0.4, math.hypot((x / 0.34 - a - 0.5) / 0.42, (y / 0.05 - b - 0.5) / 0.26))
            out[j, i] = 0.965 - 0.085 * dark + 0.042 * fibre + 0.026 * fine + 0.020 * cloud - 0.11 * fleck
    return out


def grain(out: Path, inch: float = 50) -> None:
    """A sheet 33 inches by 9, near white, so that a colour multiplied into it is that colour of stained maple."""
    from scipy.ndimage import zoom

    light = maple(round(33 * inch * 2), round(9 * inch * 2), inch * 2)
    light = zoom(light, 0.5, order=1)[..., None]
    # What is darker in maple is also browner
    colour = np.clip(1 - (1 - light) * np.array([0.86, 1.06, 1.34]), 0, 1)
    write(out / "grain.webp", colour, 74)
    write(out / "grain-up.webp", np.rot90(colour), 74)


def seat(wide: int) -> tuple[Camera, int]:
    """Where the eye is for the picture of the edge, and how tall that picture comes out."""
    turn = math.radians(-27)
    return Camera((6.5, 190, -51.5), (0.5, -4, 3.1), 66, up=(math.sin(turn), 0, math.cos(turn)), lens=0.5, focus=(0, 0, -2)), round(wide * 612 / 1280)


def edge(out: Path, along: int = 1200, thick: int = 224) -> None:
    """The same edge laid straight: deck.webp unrolled, so that a stripe anywhere in the design is the cover's own wood."""
    from scipy.ndimage import gaussian_filter1d, map_coordinates

    deck_picture = np.asarray(Image.open(out / "deck.webp").convert("RGBA"), float) / 255
    tall, wide = deck_picture.shape[:2]
    eye, _ = seat(wide)
    mesh = deck()[0]
    rows, columns = 700, 2400
    places, depth = mesh.p.reshape(rows // 3 * 3 + 1, columns, 3), mesh.uv.reshape(rows // 3 * 3 + 1, columns, 2)
    # Only the sanded side, from the top sheet's rim to the bottom one's
    third = rows // 3
    side, through = places[third:2 * third], depth[third:2 * third, 0, 1]
    v = side - eye.eye
    far = v @ eye.f
    x = (v @ eye.r) / (eye.r @ eye.r) / far
    y = (v @ eye.d) / (eye.d @ eye.d) / far
    across, down = (x + 1) / 2 * wide, tall / 2 + y * wide / 2
    inside = ((across > 8) & (across < wide - 8) & (down > 8) & (down < tall - 8)).all(0)
    first, last = np.flatnonzero(inside)[[0, -1]]
    at = np.linspace(first, last - 0.14 * (last - first), along)
    deep = np.linspace(THICK / 2 * 0.985, -THICK / 2 * 0.985, thick)
    row = np.interp(-deep, -through, np.arange(len(through)))
    grid = np.meshgrid(row, at, indexing="ij")
    px, py = (map_coordinates(a, grid, order=1) for a in (across, down))
    strip = np.stack([map_coordinates(deck_picture[..., k], [py - 0.5, px - 0.5], order=1) for k in range(3)], -1)
    # The light falls off along the deck; a stripe has to look the same at both its ends
    level = gaussian_filter1d(strip.mean(-1, keepdims=True), 160, axis=1, mode="nearest")
    strip = strip / level * level.mean(1, keepdims=True)
    # Twice as long, the second half turned around so that the two meet in the same wood
    strip = np.concatenate([strip, strip[:, ::-1]], 1)
    # A plain sheet beside a pale page needs its own outline: the brown of the glue, on the outer side of both plain sheets
    rim = np.clip(1 - np.minimum(np.arange(thick), np.arange(thick)[::-1]) / 5.0, 0, 1)[:, None, None]
    sheet_of = np.minimum((np.arange(thick) / thick * 7).astype(int), 6)
    plain = np.isin(sheet_of, (0, 3, 6))[:, None, None]
    strip = np.where(plain, strip * np.array([0.93, 0.86, 0.76]), strip)
    strip = strip * (1 - rim) + np.array([0.46, 0.30, 0.13]) * rim
    write(out / "edge.webp", strip, 80)


def popsicle(wide: float = 8.25, long: float = 32.0, thick: float = 0.34, across: int = 90, along: int = 620) -> list[Mesh]:
    """One sheet as it comes out of the press: dished a little across, and turned up at both ends. Far thicker than it is."""
    blunt = 0.48 * wide
    # Closer together toward the ends, where the outline turns
    x = np.sin(np.linspace(-math.pi / 2, math.pi / 2, along)) * (long / 2 - 1e-4)
    reach = np.clip((np.abs(x) - (long / 2 - blunt)) / blunt, 0, 1)
    half = wide / 2 * np.sqrt(np.clip(1 - reach**2.15, 1e-7, 1))
    t = np.linspace(-1, 1, across)
    X, Y = np.broadcast_to(x, (across, along)), t[:, None] * half[None, :]
    kick = np.clip(np.abs(X) - (long / 2 - 7.2), 0, None)
    lift = np.where(kick < 2.4, kick**2 / 4.8, kick - 1.2) * math.tan(math.radians(21))
    flat = np.clip(1 - kick / 5, 0.25, 1)
    Z = lift + 0.62 * np.abs(Y / (wide / 2)) ** 2.2 * flat
    top = np.stack([X, Y, Z], -1)
    under = top - np.array([0, 0, thick])
    places = np.stack([X, Y], -1)
    skins = [sheet(top, places, 0), sheet(under[::-1], places[::-1], 0)]
    for k in (0, -1):
        rim = np.stack([top[k] if k else under[k], under[k] if k else top[k]])
        skins.append(sheet(rim, np.stack([places[k], places[k]]), 1))
    return skins


@njit
def veneer(tex, thing, p, n, along, s, back, eye):
    light = tex[0]
    tall, wide = light.shape
    i, j = int((s[1] / 9.0 + 0.5) * tall), int((s[0] / 33.0 + 0.5) * wide)
    k = light[min(max(i, 0), tall - 1), min(max(j, 0), wide - 1)]
    # The near edge of a sheet is a shade deeper than its face, or a stack of them runs together
    k = 0.90 * k if thing == 0 else 0.50
    return (k, k * 0.985, k * 0.955, 0.55, 0.55, 0.04, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0), n


@njit
def bench(tex, d):
    k = 0.26 + 0.30 * max(d[2], 0.0)
    return (k, k, k)


def sheets(out: Path, wide: int = 760, samples: int = 96) -> None:
    """One bent sheet, seen from above its near side, in ten cells: the five dyes under one another, on the left with the
    grain along the sheet and on the right with the grain across it."""
    from scipy.ndimage import gaussian_filter

    light = maple(33 * 40, 9 * 40, 40.0)
    # The grain is drawn stronger than in a deck from above, because here it is a fifth of the size
    light = np.clip(0.95 - (0.965 - light) * 1.9, 0.4, 1)
    turned = np.tile(np.rot90(light[:, : 9 * 40]), (1, 4))[:, : 33 * 40]
    lamps = [
        lamp((-52, 26, 30), (0, 0, 0), 30, 26, (11.5, 11.3, 11.0), up=(0, 0, 1), fade=0.4),
        lamp((20, -30, 50), (0, 0, 0), 30, 30, (2.6, 2.7, 2.8), up=(0, 1, 0), fade=0.5),
    ]
    tilt, yaw, away = math.radians(33), math.radians(27), 100
    eye = Camera((-math.sin(yaw) * math.cos(tilt) * away, -math.cos(yaw) * math.cos(tilt) * away, math.sin(tilt) * away + 0.9), (0, 0, 0.9), 34.4, up=(0, 0, 1), flat=True)
    tall, under = round(wide * 0.40), round(wide * 0.04)
    scene, cells = Scene(popsicle()), []
    for tex in (light, turned):
        raw = expose(scene, lamps, veneer, eye, wide, tall, samples, sky=bench, tex=(np.ascontiguousarray(tex),), bounces=3)
        seen = picture(raw, 1.75, shoulder=0.85)
        for dye in DYES.values():
            stained = seen[..., :3] * np.array([int(dye[i : i + 2], 16) / 255 for i in (1, 3, 5)])
            cell = np.zeros((tall + under, wide, 4))
            # The shade it throws on the sheet below, a little lower and to the right
            shade = np.zeros((tall + under, wide))
            shade[under // 2 : under // 2 + tall, 4:] = seen[..., 3][:, :-4]
            shade = gaussian_filter(shade, 5) * 0.34
            over = np.zeros_like(shade)
            over[:tall] = seen[..., 3]
            cell[:tall, :, :3] = stained * seen[..., 3:]
            cell[..., :3] += np.array([0.17, 0.10, 0.02]) * (shade * (1 - over))[..., None]
            cell[..., 3] = over + shade * (1 - over)
            cell[..., :3] /= np.maximum(cell[..., 3:], 1e-5)
            cells.append(cell)
    write(out / "sheets.webp", np.concatenate([np.concatenate(cells[:5]), np.concatenate(cells[5:])], 1), 82, alpha=90)


def drawings(out: Path) -> None:
    """The design's pattern: seven sheets sliding into a cover's top-right corner on the slant, each a little behind the last."""
    for name, plain, dyed, says in (
        ("", "#fff6df", "#d6ea8c", "Seven Ply's pattern: seven sheets of veneer sliding out of a cover's top-right corner, each a little behind the last, the plain\n     ones cream and the dyed ones a yellow green. All seven are paler than the cover, or they could not be counted at half strength.\n     They are inside the last 208 px of the 1600 px tile both ways. Drawn by tools/render-seven-ply.py."),
        ("-dark", "#f3e6c6", "#a9cf72", "Seven Ply's pattern by night: the same seven sheets, with the light on them turned down. Drawn by tools/render-seven-ply.py."),
    ):
        # Along the slant, and across it
        lean = math.radians(-27)
        ux, uy, vx, vy = math.cos(lean), math.sin(lean), -math.sin(lean), math.cos(lean)
        body, thick = "", 15.0
        for i, back in enumerate((0, 26, 12, 44, 30, 62, 50)):
            # A sheet's free end is cut square and eased at its corners
            ox, oy = 1424 + back * ux + i * thick * vx, 70 + back * uy + i * thick * vy
            at = lambda a, b: f"{ox + a * ux + b * vx:.1f} {oy + a * uy + b * vy:.1f}"
            far, h = 260, thick - 4.2
            body += f'<path d="M{at(far, 0)}L{at(4, 0)}Q{at(0, 0)} {at(0, 4)}L{at(0, h - 4)}Q{at(0, h)} {at(4, h)}L{at(far, h)}Z" fill="{plain if i in (0, 3, 6) else dyed}"/>'
        draw(out / f"sheets-corner{name}.svg", 1600, 1600, says, body)

    # On paper the edge is seven plain shapes. Some printers draw a slanted strip of a picture or a gradient in steps.
    colours = [DYES[k] for k in ("plain", "red", "yellow", "plain", "blue", "teal", "plain")]
    for name, wide, tall, above, rise, ply, says in (
        ("menu", 1280, 720, "#0a1f0c", 281.6, 15.12, "the menu's sheet, for the still of it on the poster"),
        ("foot", 1000, 130, "#f4e2bf", 60, 10, "the foot of the poster, under the end of the page"),
    ):
        left = tall - 7 * ply
        body = f'<path d="M0 0H{wide}V{left - rise + 1:.1f}L0 {left + 1:.1f}Z" fill="{above}"/>'
        for i, colour in enumerate(colours):
            y = left + i * ply
            # The outer two have a brown line along them, or they run into the page
            body += f'<path d="M0 {y:.1f}L{wide} {y - rise:.1f}V{y - rise + ply + 0.4:.1f}L0 {y + ply + 0.4:.1f}Z" fill="{colour}"/>'
        for y in (left, tall - 1.6):
            body += f'<path d="M0 {y:.1f}L{wide} {y - rise:.1f}V{y - rise + 1.6:.1f}L0 {y + 1.6:.1f}Z" fill="#86744b"/>'
        path = out / f"edge-{name}.svg"
        draw(path, wide, tall, f"The edge of a deck in seven plain shapes: {says}, on paper. It stretches to whatever it is laid over.\n     Drawn by tools/render-seven-ply.py.", body)
        path.write_text(path.read_text().replace("<svg ", '<svg preserveAspectRatio="none" ', 1))


def main() -> int:
    p = argparse.ArgumentParser(prog="render-seven-ply.py", description="Render the pictures of the built-in design Seven Ply.")
    p.add_argument("out", type=Path, help="the folder to write the pictures into")
    p.add_argument("--wide", type=int, default=2400)
    p.add_argument("--samples", type=int, default=256)
    p.add_argument("--only", choices=["deck", "edge", "sheets", "grain", "drawings"], help="make one of them alone")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.only in (None, "drawings"):
        drawings(args.out)
    if args.only in (None, "grain"):
        grain(args.out)
    if args.only in (None, "sheets"):
        sheets(args.out)
    if args.only == "edge":
        edge(args.out)
    if args.only not in (None, "deck"):
        return 0
    plies = np.array([[*linear(c), x] for c, x in PLIES])
    lamps = [
        lamp((-90, 170, 120), (0, 0, 0), 80, 60, (27, 26, 24.5), up=(0, 0, 1), fade=0.3),
        lamp((160, 130, -60), (0, 0, 0), 40, 90, (7.5, 8.0, 9.0), up=(0, 0, 1), fade=0.5),
        lamp((-40, 60, -170), (-10, -60, 0), 170, 130, (10.5, 10.1, 9.6), up=(0, 1, 0), fade=0.5),
    ]
    eye, tall = seat(args.wide)
    raw = expose(Scene(deck()), lamps, wood, eye, args.wide, tall, args.samples, sky=shop, tex=(plies,), bounces=4)
    write(args.out / "deck.webp", picture(raw, 1.0, shoulder=0.75), 84)
    if args.only is None:
        edge(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
