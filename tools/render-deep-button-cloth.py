#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Make the four grey weaves of the built-in design Deep Button: plain, herringbone, boucle and corduroy (SPEC §25).

Usage:
    python3 tools/render-deep-button-cloth.py <out dir>

It needs numpy, scipy and Pillow. Each weave is a height at every place of a
480 px square that repeats in both directions, lit once from the upper left
and saved in grey, so a page can lay it over any dye. The numbers are seeded:
the same versions of those packages give the same pictures.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SIZE = 480
THREAD = 12  # px from one thread to the next
WIDE = 60  # px across one band of the herringbone
WALE = 24  # px from one ridge of the corduroy to the next

random = np.random.default_rng(4)
y, x = np.mgrid[0:SIZE, 0:SIZE].astype(float)


def noise(across: float, down: float) -> np.ndarray:
    """Soft noise that repeats, stretched by its two widths."""
    field = gaussian_filter(random.normal(size=(SIZE, SIZE)), (down, across), mode="wrap")
    return field / field.std()


def thread(at: np.ndarray, pitch: float) -> np.ndarray:
    """The round top of a thread, 0 at its edges and 1 along its middle."""
    return np.sqrt(np.clip(1 - ((at % pitch) / pitch * 2 - 1) ** 2, 0, 1))


def save(out: Path, name: str, height: np.ndarray, low: float, steep: float, side: float = 0.55, soft: float = 0.6) -> None:
    """Light a height from the upper left and save it in grey, from `low` to white."""
    height = gaussian_filter(height, soft, mode="wrap")
    across = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    down = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    light = (steep * across * side + steep * down * 0.5 + 0.67) / np.sqrt(1 + (steep * across) ** 2 + (steep * down) ** 2)
    light = np.clip(light, 0, 1) * (0.72 + 0.28 * (height - height.min()) / np.ptp(height))
    dark, bright = np.percentile(light, 0.5), np.percentile(light, 99.5)
    light = np.clip((light - dark) / (bright - dark), 0, 1)
    Image.fromarray(((low + (1 - low) * light) * 255).astype("uint8")).save(out / f"cloth-{name}.webp", quality=72, method=6)


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)

    # Warp and weft pass over and under each other.
    warp, weft = noise(1.2, 40) * 0.9, noise(40, 1.2) * 0.9
    over = (x // THREAD + y // THREAD) % 2
    plain = np.where(over == 0, thread(x + warp, THREAD) * (0.55 + 0.45 * thread(y, THREAD)), thread(y + weft, THREAD) * (0.55 + 0.45 * thread(x, THREAD)))
    save(out, "plain", plain * 3 + noise(1, 1) * 0.10 + noise(0.8, 9) * 0.12, 0.62, 1.1)

    # Slanted threads that change direction at every band.
    slant = np.where((x // WIDE) % 2 == 0, x, -x)
    bone = thread(y + slant + noise(3, 3) * 0.5, THREAD) * 2.6 + noise(1, 1) * 0.12 + noise(6, 1) * 0.12
    bone -= np.where((x % WIDE < 1.5) | (x % WIDE > WIDE - 1.5), 1.2, 0)
    save(out, "herringbone", bone, 0.46, 1.25, side=0.0)

    # Small curls lying on each other.
    curls = np.zeros((SIZE, SIZE))
    for _ in range(4200):
        cx, cy = random.uniform(0, SIZE, 2)
        wide, begin, turn = random.uniform(3.5, 12), random.uniform(0, 6.28), random.uniform(1.6, 4.2)
        along = np.linspace(0, turn, 46)
        reach = wide * (1 - 0.07 * along)
        px = cx + reach * np.cos(begin + along)
        py = cy + reach * np.sin(begin + along) * random.uniform(0.8, 1.1)
        top = random.uniform(0, 4)
        for qx, qy in zip(px, py):
            ix, iy = int(qx), int(qy)
            near_x, near_y = np.meshgrid(np.arange(ix - 4, ix + 5), np.arange(iy - 4, iy + 5))
            inside = 1 - ((near_x - qx) ** 2 + (near_y - qy) ** 2) / 9.5
            lump = top + 2.3 * np.sqrt(np.clip(inside, 0, 1))
            lump[inside <= 0] = -9
            np.maximum.at(curls, (near_y % SIZE, near_x % SIZE), lump)
    save(out, "boucle", curls + noise(0.7, 0.7) * 0.12, 0.45, 0.6, soft=0.7)

    # Ridges with a cut pile.
    ridges = thread(x + noise(2, 60) * 0.5, WALE) ** 0.8 * 5 + noise(0.7, 2.2) * 0.28
    save(out, "corduroy", ridges, 0.48, 0.8)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
