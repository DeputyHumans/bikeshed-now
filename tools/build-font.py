#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Build a self-hosted font from an upstream OFL face: the UI font, and the built-in designs' fonts (SPEC §10, §25).

Usage:
    npm pack inter-ui                       # or fetch the upstream release
    tar xzf inter-ui-*.tgz package/variable/InterVariable.woff2
    python3 tools/build-font.py package/variable/InterVariable.woff2

With no options it builds app/public/fonts/bikeshed-sans-var.woff2, Bikeshed
Sans, exactly as it always has. The options build any other subset the same
way, for the built-in designs under content/designs/:

    python3 tools/build-font.py <input.ttf|.woff2>
        --output content/designs/quiet-and-classic/classic/bundle/fonts/classic-serif.woff2
        --family "Bikeshed Classic Serif"
        [--style Italic]              # the subfamily name; default Regular
        [--weight 400-700 | 400]      # a range keeps the weight axis, one value pins it
        [--axis opsz=20 ...]          # pin another axis away from its default
        [--unicodes U+0000-017F,...]  # default: the latin and latin-ext ranges below
        [--features tnum,zero]        # layout features kept beside the default set
        [--drop liga]                 # layout features left out, though the default set keeps them
        [--freeze lnum]               # make these features' forms the default ones
        [--figures-only]              # tabular figures leave the space, the point and the comma as they are
        [--plain-zero]                # draw a slashed tabular zero without its slash
        [--space 0.25]                # the word space's width, in em
        [--bearings U+0031=70,70]     # the clear space left and right of a character, in font units
        [--rule U+002D=62]            # how thick a dash is drawn, in font units
        [--compose "U+002D=U+00B7@-100,0;U+00B7@0,0;U+00B7@100,0"]
                                      # redraw a character from copies of another
        [--licence fonts/OFL.txt]     # the licence file the copyright note points at

A static input (no fvar table) is subset and renamed only; --weight and --axis
do not apply to it. Every axis not named is pinned to its default.

--freeze points each character at the form a feature would substitute for it,
so the default is that form with no CSS asked of it. A face whose own figures
are old-style ships lining ones that way, and keeps old-style, tabular and
slashed forms for whoever asks for them, since its lookups start from the
lining forms too. --plain-zero is for a face whose only tabular zero is slashed,
which a price has no use for: it becomes the ordinary zero, centred in the width
the other tabular figures keep. --space sets the advance of the space and the
no-break space, for a condensed face whose word space closes up. --bearings
is for a face with no figures of their own widths, whose 1 stands in a hole as
wide as an 8: it moves the outline and sets the advance, and draws nothing. --rule is for a
display face whose dashes are hairlines that vanish from INV-2026-013 at 30 px.

The bytes depend on Python's hash seed and the clock, so two runs differ. For
a file someone else can rebuild exactly, fix both:

    PYTHONHASHSEED=0 SOURCE_DATE_EPOCH=1795824000 python3 tools/build-font.py ...

The built-in designs' fonts were built that way; the exact command for each
file is in the OFL.txt beside it.

Why this exists rather than a font CDN
--------------------------------------
This product holds documents people mark confidential, and a CDN link tells a
third party the viewer's IP, user agent and referer on every page load. That is
an unacceptable default for a self-hosted tool, it fails a security review on
sight, and it breaks entirely in an air-gapped deployment.

Why the output is renamed
-------------------------
The upstream face is under the SIL Open Font License 1.1. Subsetting and
restricting an axis are modifications, and shipping a modified file under the
upstream name would imply the upstream project vouches for it. Where the
upstream declares a Reserved Font Name, the OFL forbids a modified version to
carry it at all. Renaming a derivative is explicitly permitted and is the
honest thing to do either way. Attribution and the full license text live in
the OFL.txt beside each output (app/public/fonts/OFL.txt for the UI font) and
in THIRD_PARTY_LICENSES.md.

The output is committed as a binary asset. The secrets guard keeps an explicit
allowlist of tracked binaries and byte-scans each one, so this file cannot
become a place where a forbidden string hides.

Requires: fontTools with brotli (pip install fonttools brotli).
"""

from __future__ import annotations

import argparse
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUTPUT = Path(__file__).resolve().parent.parent / "app/public/fonts/bikeshed-sans-var.woff2"

FAMILY = "Bikeshed Sans"

# The weight range the design system actually uses. Everything outside it is
# dead bytes in every page load.
WEIGHT_MIN, WEIGHT_MAX = 300, 800

# Google Fonts' latin and latin-ext ranges. Together they cover Western and
# Central European text plus the punctuation and currency a document interface
# needs, which is the whole audience this file is sized for.
UNICODES = ",".join(
    [
        # latin
        "U+0000-00FF", "U+0131", "U+0152-0153", "U+02BB-02BC", "U+02C6",
        "U+02DA", "U+02DC", "U+0304", "U+0308", "U+0329", "U+2000-206F",
        "U+2074", "U+20AC", "U+2122", "U+2191", "U+2193", "U+2212", "U+2215",
        "U+FEFF", "U+FFFD",
        # latin-ext
        "U+0100-02AF", "U+1E00-1E9F", "U+1EF2-1EFF", "U+2020", "U+20A0-20AB",
        "U+20AD-20C0", "U+2113", "U+2C60-2C7F", "U+A720-A7FF",
    ]
)

# The two features this design system asks for by name: tabular figures for
# aligned numerics and slashed zero so an id is unambiguous.
FEATURES = ["tnum", "zero"]

LICENCE = "app/public/fonts/OFL.txt"

RIBBI = {"Regular", "Italic", "Bold", "Bold Italic"}


def single_substitutions(font: TTFont, tags: list[str]) -> dict[str, str]:
    """Every one-for-one substitution the named GSUB features make, in lookup order."""
    out: dict[str, str] = {}
    if "GSUB" not in font or not font["GSUB"].table.FeatureList:
        return out
    gsub = font["GSUB"].table
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag not in tags:
            continue
        for index in record.Feature.LookupListIndex:
            lookup = gsub.LookupList.Lookup[index]
            for sub in lookup.SubTable:
                if lookup.LookupType == 7:
                    sub = sub.ExtSubTable
                for source, target in (getattr(sub, "mapping", None) or {}).items():
                    out.setdefault(source, target)
    return out


def freeze(font: TTFont, tags: list[str]) -> None:
    """Point each character at the form the named features give it, so that form is the default."""
    mapping = single_substitutions(font, tags)
    if not mapping:
        raise SystemExit(f"--freeze {','.join(tags)}: the face has no single substitutions for these features")
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap = {cp: mapping.get(glyph, glyph) for cp, glyph in table.cmap.items()}


def figures_only(font: TTFont) -> None:
    """Keep the tabular feature to figures. A face that also sets the space in a figure's width opens a hole between the words of every table."""
    cmap = font.getBestCmap()
    others = {cmap[cp] for cp in (*range(0x20, 0x30), *range(0x3A, 0x7F), 0xA0, 0x2013, 0x2014, 0x2026) if cp in cmap}
    gsub = font["GSUB"].table
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag != "tnum":
            continue
        for index in record.Feature.LookupListIndex:
            lookup = gsub.LookupList.Lookup[index]
            for sub in lookup.SubTable:
                mapping = getattr(sub.ExtSubTable if lookup.LookupType == 7 else sub, "mapping", None)
                for glyph in others & set(mapping or {}):
                    del mapping[glyph]


def plain_zero(font: TTFont) -> None:
    """Draw the tabular zero as the face's ordinary zero, centred in the width its figures share."""
    from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent

    if "glyf" not in font:
        raise SystemExit("--plain-zero needs a TrueType-outlined face")
    plain = font.getBestCmap().get(0x30)
    tabular = single_substitutions(font, ["tnum"]).get(plain)
    if not tabular:
        raise SystemExit("--plain-zero: the face's tnum feature has no zero of its own")
    width = font["hmtx"][tabular][0]
    # A composite takes its part's variations and has none of its own. The table is read against
    # the outlines as they are, so it goes first.
    if "gvar" in font:
        font["gvar"].variations[tabular] = []
    component = GlyphComponent()
    component.glyphName = plain
    component.x, component.y = round((width - font["hmtx"][plain][0]) / 2), 0
    component.flags = 0
    glyph = Glyph()
    glyph.numberOfContours = -1
    glyph.components = [component]
    font["glyf"][tabular] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][tabular] = (width, glyph.xMin)


def widen_space(font: TTFont, em: float) -> None:
    """Set the advance of the space and the no-break space to `em`."""
    width = round(em * font["head"].unitsPerEm)
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    for cp in (0x20, 0xA0):
        glyph = cmap.get(cp)
        if glyph:
            hmtx[glyph] = (width, hmtx[glyph][1])


def set_bearings(font: TTFont, spec: str) -> None:
    """Set a character's left and right side bearings, in font units, and leave its outline as drawn."""
    if "glyf" not in font or "fvar" in font:
        raise SystemExit("--bearings needs a TrueType-outlined face of one weight")
    character, _, sides = spec.partition("=")
    glyph = font.getBestCmap().get(int(character.upper().removeprefix("U+"), 16))
    left, _, right = sides.partition(",")
    if not glyph or not left or not right or font["glyf"][glyph].isComposite():
        raise SystemExit(f"--bearings {spec}: expected U+XXXX=LEFT,RIGHT, with a character drawn in outlines of its own")
    outline = font["glyf"][glyph]
    outline.coordinates.translate((int(left) - outline.xMin, 0))
    outline.recalcBounds(font["glyf"])
    font["hmtx"][glyph] = (outline.xMax + int(right), outline.xMin)


def set_rule(font: TTFont, spec: str) -> None:
    """Draw a dash thicker or thinner, in font units, about its own middle."""
    if "glyf" not in font or "fvar" in font:
        raise SystemExit("--rule needs a TrueType-outlined face of one weight")
    character, _, thick = spec.partition("=")
    glyph = font.getBestCmap().get(int(character.upper().removeprefix("U+"), 16))
    if not glyph or not thick or font["glyf"][glyph].isComposite():
        raise SystemExit(f"--rule {spec}: expected U+XXXX=HEIGHT, with a dash drawn in outlines of its own")
    outline = font["glyf"][glyph]
    middle, scale = (outline.yMin + outline.yMax) / 2, int(thick) / (outline.yMax - outline.yMin)
    outline.coordinates.translate((0, -middle))
    outline.coordinates.scale((1, scale))
    outline.coordinates.translate((0, middle))
    outline.coordinates.toInt()
    outline.recalcBounds(font["glyf"])


def compose(font: TTFont, spec: str) -> None:
    """Redraw a character as copies of other glyphs of the face, each moved by an offset in font units.

    A face that draws one character badly but draws its parts well (a dot-matrix
    face whose full stop is a cross of five dots, while its middle dot is one) gets
    that character made of its own parts. The new glyph is a composite, so it
    follows the parts through every weight the face keeps.
    """
    from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent

    if "glyf" not in font:
        raise SystemExit("--compose needs a TrueType-outlined face")
    cmap = font.getBestCmap()
    glyf = font["glyf"]
    target_text, _, parts = spec.partition("=")
    target = cmap.get(int(target_text.upper().removeprefix("U+"), 16))
    if not target or not parts:
        raise SystemExit(f"--compose {spec}: expected U+XXXX=U+YYYY@DX,DY;..., with both characters in the face")
    glyph = Glyph()
    glyph.numberOfContours = -1
    glyph.components = []
    for part in parts.split(";"):
        source_text, _, offset = part.partition("@")
        source = cmap.get(int(source_text.upper().removeprefix("U+"), 16))
        if not source:
            raise SystemExit(f"--compose {spec}: {source_text} is not in the face")
        dx, _, dy = offset.partition(",")
        component = GlyphComponent()
        component.glyphName = source
        component.x, component.y = int(dx or 0), int(dy or 0)
        component.flags = 0
        glyph.components.append(component)
    glyf[target] = glyph
    glyph.recalcBounds(glyf)
    advance = font["hmtx"][target][0]
    font["hmtx"][target] = (advance, glyph.xMin)
    # The old outline's variations no longer fit the new glyph; a composite takes its parts' own.
    if "gvar" in font:
        font["gvar"].variations[target] = []


def rename(font: TTFont, source_note: str, family: str = FAMILY, style: str = "Regular") -> None:
    """Point every family/name record at the derivative's own name."""
    name = font["name"]
    # A style outside the four a legacy menu knows (Regular, Italic, Bold, Bold
    # Italic) joins the legacy family name, as the OpenType spec asks; the
    # typographic family (16) and subfamily (17) stay whole.
    legacy_family = family if style in RIBBI else f"{family} {style.replace(' Italic', '')}"
    legacy_style = style if style in RIBBI else ("Italic" if style.endswith("Italic") else "Regular")
    postscript = family.replace(" ", "") + ("" if style == "Regular" else "-" + style.replace(" ", ""))
    records = {
        0: source_note,
        1: legacy_family,
        2: legacy_style,
        3: f"{family};bikeshed" if style == "Regular" else f"{family} {style};bikeshed",
        4: family if style == "Regular" else f"{family} {style}",
        6: postscript,
        16: family,
        17: style,
    }
    for name_id, value in records.items():
        name.setName(value, name_id, 3, 1, 0x409)  # Windows, Unicode BMP, en-US
        name.setName(value, name_id, 1, 0, 0)  # Macintosh, Roman, English
    # Drop every other localization: they describe the upstream face, not this one.
    name.names = [n for n in name.names if n.nameID in records]


def weight_range(text: str) -> tuple[float, float]:
    """`400-700` keeps a range of the weight axis; `400` pins it."""
    low, _, high = text.partition("-")
    lo = float(low)
    return (lo, float(high) if high else lo)


def axis_pin(text: str) -> tuple[str, float]:
    tag, _, value = text.partition("=")
    if len(tag) != 4 or not value:
        raise argparse.ArgumentTypeError(f"expected TAG=VALUE with a four-letter axis tag, got {text!r}")
    return tag, float(value)


def parse(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        prog="build-font.py",
        description="Subset, restrict and rename an upstream OFL face into a WOFF2.",
        epilog="With only an input it builds Bikeshed Sans into app/public/fonts/.",
    )
    p.add_argument("source", type=Path, help="the upstream face, .ttf, .otf or .woff2")
    p.add_argument("--output", type=Path, default=OUTPUT, help="where to write the WOFF2")
    p.add_argument("--family", default=FAMILY, help="the derivative's family name, without any Reserved Font Name")
    p.add_argument("--style", default="Regular", help="the subfamily name: Regular, Italic, SemiBold ...")
    p.add_argument("--weight", type=weight_range, default=(WEIGHT_MIN, WEIGHT_MAX), help="MIN-MAX keeps a range of the weight axis; one value pins it")
    p.add_argument("--axis", type=axis_pin, action="append", default=[], help="TAG=VALUE pins another axis; repeatable")
    p.add_argument("--unicodes", default=UNICODES, help="the code points kept, as fontTools reads them")
    p.add_argument("--features", default=",".join(FEATURES), help="layout features kept beside the subsetter's default set")
    p.add_argument("--drop", default="", help="layout features left out of the default set, such as liga for a face that loops its st")
    p.add_argument("--freeze", default="", help="features whose single substitutions become the default forms, such as lnum")
    p.add_argument("--figures-only", action="store_true", help="keep tnum to the figures, for a face that widens the space and the points too")
    p.add_argument("--plain-zero", action="store_true", help="draw the tabular zero as the ordinary zero, in the tabular width")
    p.add_argument("--space", type=float, default=None, help="the advance of the space and the no-break space, in em")
    p.add_argument("--bearings", action="append", default=[], help="U+XXXX=LEFT,RIGHT: set a character's side bearings, in font units; repeatable")
    p.add_argument("--rule", action="append", default=[], help="U+XXXX=HEIGHT: how thick a dash is drawn, in font units; repeatable")
    p.add_argument("--compose", action="append", default=[], help="U+XXXX=U+YYYY@DX,DY;...: redraw a character from copies of other glyphs; repeatable")
    p.add_argument("--licence", default=LICENCE, help="the licence file the copyright record points at")
    return p.parse_args(argv)


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    args = parse(sys.argv[1:])
    source_path = args.source
    family = args.family
    weight_min, weight_max = args.weight
    pins = dict(args.axis)
    font = TTFont(source_path, lazy=False)

    original_copyright = ""
    for record in font["name"].names:
        if record.nameID == 0:
            original_copyright = str(record)
            break

    variable = "fvar" in font
    if variable:
        # Pin every axis except weight. An optical-size axis the stylesheet never
        # varies is pure payload, and pinning it makes the output deterministic.
        axis_limits = {}
        for axis in font["fvar"].axes:
            if axis.axisTag == "wght":
                if weight_min == weight_max:
                    axis_limits["wght"] = weight_min
                else:
                    default = min(max(axis.defaultValue, weight_min), weight_max)
                    axis_limits["wght"] = (weight_min, default, weight_max)
            else:
                axis_limits[axis.axisTag] = pins.get(axis.axisTag, axis.defaultValue)
        font = instancer.instantiateVariableFont(font, axis_limits, updateFontNames=False)

        # Round-trip before subsetting. The instancer leaves some tables lazily
        # bound to the pre-instance glyph order, and the subsetter then trips over a
        # glyph the instancer already removed. Serializing forces everything to
        # agree on one glyph set.
        buffer = io.BytesIO()
        font.flavor = None
        font.save(buffer)
        buffer.seek(0)
        font = TTFont(buffer, lazy=False)

    if args.freeze:
        freeze(font, [tag for tag in args.freeze.split(",") if tag])
    if args.figures_only:
        figures_only(font)
    if args.plain_zero:
        plain_zero(font)
    if args.space is not None:
        widen_space(font, args.space)
    for spec in args.bearings:
        set_bearings(font, spec)
    for spec in args.rule:
        set_rule(font, spec)
    for spec in args.compose:
        compose(font, spec)

    options = subset.Options()
    options.flavor = "woff2"
    # The subsetter's default feature set, plus the ones a design asks for by
    # name. Keeping "*" would carry every stylistic set in the upstream face
    # for nothing.
    options.layout_features = [f for f in options.layout_features if f not in args.drop.split(",")] + [f for f in args.features.split(",") if f]
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.notdef_outline = True
    options.recalc_bounds = True
    options.drop_tables += ["DSIG"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=subset.parse_unicodes(args.unicodes))
    subsetter.subset(font)

    if not variable:
        change = "subset"
    elif weight_min == weight_max:
        change = "subset and instanced"
    else:
        change = "subset and weight-restricted"
    rename(
        font,
        f"{original_copyright} — {change} for Bikeshed; "
        f"licensed under the SIL Open Font License 1.1. See {args.licence}.",
        family,
        args.style,
    )

    output = args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    font.flavor = "woff2"
    font.save(output)

    size = output.stat().st_size
    shown = output.relative_to(OUTPUT.parent.parent.parent.parent) if output == OUTPUT else output
    print(f"wrote {shown} ({size / 1024:.1f} KB)")
    print(f"  family : {family}" + ("" if args.style == "Regular" else f" {args.style}"))
    if variable:
        print(f"  weight : {weight_min:g}" + ("" if weight_min == weight_max else f"-{weight_max:g}"))
    print(f"  source : {source_path.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
