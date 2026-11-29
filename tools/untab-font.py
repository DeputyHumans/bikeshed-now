#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Take glyphs out of a built font's tabular figures, in place (SPEC §25).

Usage:
    python3 tools/untab-font.py FONT.woff2 [--glyphs hyphen,minus]

Tabular figures give every figure one width, so columns of numbers line up.
Some faces put the hyphen and the minus into that set too, which spreads an
id such as INV-2026-013 into "INV - 2026 - 013". This removes the named
glyphs, and every form another feature substitutes for them (a hyphen raised
beside capitals, say), from the substitutions `tnum` makes, so they keep their
own widths while the figures still line up.

The file is read and written again with its timestamp kept, so a run on the
same input gives the same bytes.
"""

import argparse
import sys

from fontTools.ttLib import TTFont


def untab(font: TTFont, glyphs: set[str]) -> int:
    """Remove `glyphs`, and the forms other features give them, from tnum; return how many mappings went."""
    if "GSUB" not in font or not font["GSUB"].table.FeatureList:
        return 0
    gsub = font["GSUB"].table
    lookups = gsub.LookupList.Lookup
    tabular = {i for r in gsub.FeatureList.FeatureRecord if r.FeatureTag == "tnum" for i in r.Feature.LookupListIndex}
    others = [s.mapping for i, lookup in enumerate(lookups) if i not in tabular for s in lookup.SubTable if hasattr(s, "mapping")]
    names = set(glyphs)
    # A raised or case form substitutes for the glyph, and may itself have a further form: follow a few steps.
    for _ in range(3):
        names.update(m[n] for m in others for n in list(names) if n in m)
    removed = 0
    for i in tabular:
        for s in lookups[i].SubTable:
            for n in names:
                if hasattr(s, "mapping") and s.mapping.pop(n, None) is not None:
                    removed += 1
    return removed


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("font", help="the built font, changed in place")
    p.add_argument("--glyphs", default="hyphen,minus", help="glyph names to keep out of tnum")
    args = p.parse_args(argv)
    font = TTFont(args.font, recalcTimestamp=False)
    removed = untab(font, {g for g in args.glyphs.split(",") if g})
    if not removed:
        raise SystemExit(f"{args.font}: tnum maps none of {args.glyphs}, so nothing would change")
    font.save(args.font)
    print(f"{args.font}: {removed} tabular mapping(s) removed")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
