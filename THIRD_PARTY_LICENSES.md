# Third-party licenses

Bikeshed is Apache-2.0 (see `LICENSE`). This file records what else is involved, and is the evidence behind the licence gate in CI.

Two kinds of third-party material, and only the first is redistributed here:

- **Vendored** — files that ship inside this repository. The fonts, and the material recorded in `NOTICE`.
- **Fetched** — npm dependencies, which are downloaded at install time and are not part of this distribution. Listed for review, not because we redistribute them.

---

## Vendored

### app/public/fonts/bikeshed-sans-var.woff2 — "Bikeshed Sans"

A derivative of **Inter**, by Rasmus Andersson and the Inter Project Authors, under the **SIL Open Font License 1.1**.

Changes: subset to the Latin and Latin Extended ranges, the optical-size axis pinned to its default, the weight axis restricted to 300–800, and renamed. Reproduce with `python3 tools/build-font.py <InterVariable.woff2>`.

The rename is deliberate. Subsetting and restricting an axis are modifications, and shipping a modified file under the upstream name would imply the upstream project vouches for it. The full OFL text and the attribution are in `app/public/fonts/OFL.txt`, and **the OFL applies to the font files only** — it does not extend to any other part of this work.

### content/designs/*/*/bundle/fonts/*.woff2 — the built-in designs' fonts

Derivatives of upstream faces under the **SIL Open Font License 1.1**, each taken from the google/fonts repository at commit `5026800714d07231937d92eb4cceabf06e05d74e`, subset to Basic Latin, Latin-1 Supplement, Latin Extended-A and common punctuation and currency, restricted to the weights its design uses, and renamed. The Bikeshed design ships Bikeshed Sans, above, and its italic (400–700), a derivative of Inter, version 4.001, © 2016 The Inter Project Authors, with no Reserved Font Name, renamed Bikeshed Sans; in both, the hyphen and the minus, and the forms that stand in for them, are taken out of the tabular figures, so an id keeps a hyphen of its own width.

| Design | Shipped as | Derivative of | Upstream copyright | Reserved Font Name |
|---|---|---|---|---|
| Classic | Bikeshed Classic Serif (400, 700) | Charis SIL, version 6.101 | © 1997–2022 SIL International | "Charis" and "SIL" |
| Classic | Bikeshed Classic Text (roman, italic; 400–700) | Hanken Grotesk, version 3.013 | © 2021 The Hanken Grotesk Project Authors | none |
| Technical | Bikeshed Technical Sans (roman, italic; 400–600) | IBM Plex Sans, version 3.201 | © 2017 IBM Corp. | "Plex" |
| Technical | Bikeshed Technical Mono (400, 600) | IBM Plex Mono, version 2.3 | © 2017 IBM Corp. | "Plex" |
| Editorial | Bikeshed Editorial Display (400) | Libre Caslon Display, version 1.100 | © 2012 The Libre Caslon Display Authors | none |
| Editorial | Bikeshed Editorial Text (roman, italic; 400–700) | Newsreader, version 1.003 | © 2020 The Newsreader Project Authors | none |
| Accessible | Bikeshed Accessible Sans (roman, italic; 400–700) | Atkinson Hyperlegible Next, version 2.001 | © 2020–2024 The Atkinson Hyperlegible Next Project Authors | none |
| Accessible | Bikeshed Accessible Mono (400–700) | Atkinson Hyperlegible Mono, version 2.001 | © 2020–2024 The Atkinson Hyperlegible Mono Project Authors | none |
| Nightglow | Bikeshed Nightglow Display (600–700) | Sora, version 2.000 | © 2019 The Sora Project Authors | none |
| Nightglow | Bikeshed Nightglow Text (roman, italic; 400–700) | Funnel Sans, version 1.000 | © 2023 The Funnel Project Authors | none |
| Nightglow | Bikeshed Nightglow Mono (400–600) | JetBrains Mono, version 2.211 | © 2020 The JetBrains Mono Project Authors | none |
| Broadside | Bikeshed Broadside Display (900, extra condensed) | Archivo, version 2.001 | © 2020 The Archivo Project Authors | none |
| Broadside | Bikeshed Broadside Text (roman, italic; 400–700) | Archivo, version 2.001 | © 2020 The Archivo Project Authors | none |
| Earthen | Bikeshed Earthen Display (400) | Young Serif, version 3.003 | © 2023 The Young Serif Project Authors | none |
| Earthen | Bikeshed Earthen Text (roman, italic; 400–700) | Rosario, version 1.201 | © 2019 The Rosario Project Authors | none |
| Silverpoint | Bikeshed Silverpoint Display (roman 500–700, italic 500) | Cormorant Garamond, version 4.001 | © 2015 The Cormorant Project Authors | none |
| Silverpoint | Bikeshed Silverpoint Text (roman, italic; 400–600) | Jost, version 3.710 | © 2020 The Jost Project Authors | none |
| Ledgerline | Bikeshed Ledgerline Display (400, 600) | Spectral, version 2.005 | © 2017 The Spectral Project Authors | none |
| Ledgerline | Bikeshed Ledgerline Text (roman, italic; 400–700) | Public Sans, version 2.001 | © 2015 The Public Sans Project Authors | none |
| Timetable | Bikeshed Timetable (roman, italic; 400–700) | Instrument Sans, version 1.000 | © 2022 The Instrument Sans Project Authors | none |
| Sunday Supplement | Bikeshed Sunday Supplement Display (400) | Gloock, version 1.000 | © 2022 The Gloock Project Authors | none |
| Sunday Supplement | Bikeshed Sunday Supplement Text (roman, italic; 400–700) | Source Serif 4, version 4.004 | © 2014-2021 Adobe Systems Incorporated | "Source" |
| Two Ink | Bikeshed Two Ink Display (600–800) | Bricolage Grotesque, version 1.001 | © 2022 The Bricolage Grotesque Project Authors | none |
| Two Ink | Bikeshed Two Ink Text (roman, italic; 400–700) | Work Sans, version 2.012 | © 2019 The Work Sans Project Authors | none |
| Zine Machine | Bikeshed Zine Machine Display (700) | Rubik Mono One, version 2.000 | © 2015 The Rubik Project Authors | none |
| Zine Machine | Bikeshed Zine Machine Text (roman, italic; 400–700) | Bitter, version 3.021 | © 2011 The Bitter Project Authors | "Bitter Pro" |
| Zine Machine | Bikeshed Zine Machine Mono (400, 700) | Courier Prime, version 3.018 | © 2015 The Courier Prime Project Authors | none |
| Broadsheet | Bikeshed Broadsheet Display (700) | Old Standard TT, version 3.000 | © 2011 The Old Standard Project Authors | none |
| Broadsheet | Bikeshed Broadsheet Text (roman, italic; 400, 700) | PT Serif, version 1.000 | © 2010, ParaType Ltd | "PT Sans" and "PT Serif" and "ParaType" |
| Field Notes | Bikeshed Field Notes Display (600) | Zilla Slab, version 1.1 | © 2017, The Mozilla Foundation | none |
| Field Notes | Bikeshed Field Notes Text (roman, italic; 400–700) | Literata, version 3.103 | © 2017 The Literata Project Authors | none |
| Terminal Velocity | Bikeshed Terminal Velocity Display (500–700) | Martian Mono, version 1.000 | © 2021 The Martian Mono Project Authors | none |
| Terminal Velocity | Bikeshed Terminal Velocity Text (roman, italic; 400, 700) | Iosevka Charon, version 34.100 | © 2025, the Iosevka Project authors | none |
| Terminal Velocity | Bikeshed Terminal Velocity Mono (400, 700) | Iosevka Charon Mono, version 34.100 | © 2025, the Iosevka Project authors | none |
| Blueprint | Bikeshed Blueprint Display (500) | Tomorrow, version 2.002 | © 2019 The Tomorrow Project Authors | none |
| Blueprint | Bikeshed Blueprint Text (roman, italic; 400–700) | Albert Sans, version 1.025 | © 2021 The Albert Sans Project Authors | none |
| Hearth | Bikeshed Hearth Display (600–700) | Petrona, version 2.001 | © 2019 The Petrona Project Authors | none |
| Hearth | Bikeshed Hearth Text (roman, italic; 400–700) | Figtree, version 2.002 | © 2022 The Figtree Project Authors | none |
| Velvet Rope | Bikeshed Velvet Rope Display (500–600) | Cinzel, version 2.000 | © 2020 The Cinzel Project Authors | none |
| Velvet Rope | Bikeshed Velvet Rope Text (roman, italic; 400–700) | Sofia Sans, version 4.101 | © 2019 The Sofia Sans Project Authors | none |
| Perfumery | Bikeshed Perfumery Display (400) | Bellefair, version 1.003 | © 2015 The Bellefair Project Authors | none |
| Perfumery | Bikeshed Perfumery Text (roman, italic; 400–700) | Rethink Sans, version 1.001 | © 2022 The Rethink Sans Project Authors | none |
| Spec Sheet | Bikeshed Spec Sheet Display (700–800) | Big Shoulders Display, version 2.002 | © 2019 The Big Shoulders Project Authors | none |
| Spec Sheet | Bikeshed Spec Sheet Text (roman, italic; 400–700) | Red Hat Text, version 1.030 | © 2024 The Red Hat Project Authors | none |
| Neo Brutal | Bikeshed Neo Brutal Display (400) | Archivo Black, version 1.006 | © 2017 The Archivo Black Project Authors | none |
| Neo Brutal | Bikeshed Neo Brutal Text (roman, italic; 400–700) | Rubik, version 2.300 | © 2015 The Rubik Project Authors | none |
| Poster Child | Bikeshed Poster Child Display (400) | Anton, version 2.116 | © 2020 The Anton Project Authors | none |
| Poster Child | Bikeshed Poster Child Text (roman, italic; 400, 700) | Asap Condensed, version 3.001 | © 2018 The Asap Project Authors | none |
| Stadium | Bikeshed Stadium Display (400) | Saira Stencil One, version 1.004 | © 2019 The Saira Stencil Project Authors | none |
| Stadium | Bikeshed Stadium Text (roman, italic; 400–700) | Saira, version 1.101 | © 2020 The Saira Project Authors | none |
| Clearance Sale | Bikeshed Clearance Sale Display (400) | Bungee, version 2.000 | © 2023 The Bungee Project Authors | none |
| Clearance Sale | Bikeshed Clearance Sale Headline (400) | Lilita One, version 1.002 | © 2011 Juan Montoreano | "Lilita" |
| Clearance Sale | Bikeshed Clearance Sale Text (roman, italic; 400, 700) | Bai Jamjuree, version 1.000 | © 2018 Bai Jamjuree | none |
| Sourdough | Bikeshed Sourdough Display (400) | Bagel Fat One, version 1.000 | © 2022 The Bagel Fat Project Authors | none |
| Sourdough | Bikeshed Sourdough Text (roman, italic; 400–700) | Karla, version 2.004 | © 2019 The Karla Project Authors | none |
| Ceramics | Bikeshed Ceramics Display (400–700) | Brygada 1918, version 3.006 | © 2020 The Brygada 1918 Project Authors | none |
| Ceramics | Bikeshed Ceramics Text (roman, italic; 400–700) | Mulish, version 3.603 | © 2016 The Mulish Project Authors | none |
| Letterpress | Bikeshed Letterpress Display (400) | Abril Fatface, version 1.001 | © 2011 TypeTogether | "Abril" and "Abril Fatface" |
| Letterpress | Bikeshed Letterpress Text (roman, italic; 400–700) | Crimson Pro, version 1.003 | © 2018 The Crimson Pro Project Authors | none |
| Market Stall | Bikeshed Market Stall Display (400) | Caveat Brush, version 1.096 | © 2015 Google Inc. All Rights Reserved | none |
| Market Stall | Bikeshed Market Stall Text (roman, italic; 400–700) | Cabin, version 3.001 | © 2018 The Cabin Project Authors | none |
| Concierge | Bikeshed Concierge Display (400) | Forum, version 1.000 | © 2011, Denis Masharov | "Forum" |
| Concierge | Bikeshed Concierge Text (roman, italic; 400–700) | Libre Caslon Text, version 2.000 | © 2018 The Libre Caslon Text Project Authors | none |
| Bureaucracy Deluxe | Bikeshed Bureaucracy Deluxe Display (700) | Stardos Stencil, version 1.001 | © 2011 by vernon adams | "Stardos" and "Stardos Stencil" |
| Bureaucracy Deluxe | Bikeshed Bureaucracy Deluxe Text (roman, italic; 400, 600, 700) | IBM Plex Serif, version 2.6 | © 2017 IBM Corp | "Plex" |
| Mild Panic | Bikeshed Mild Panic (roman, italic; 400–800, 400) | Shantell Sans, version 1.011 | © 2022 The Shantell Sans Project Authors | none |
| Sticker Book | Bikeshed Sticker Book Display (600–800) | Baloo 2, version 1.700 | © 2019 The Baloo 2 Project Authors | none |
| Sticker Book | Bikeshed Sticker Book Text (roman, italic; 400–700) | Gantari, version 1.000 | © 2022 The Gantari Project Authors | none |
| Moss | Bikeshed Moss Display (400) | Alike Angular, version 1.300 | © 2009 The Alike Angular Project Authors | "Alike" and "Alike Angular" |
| Moss | Bikeshed Moss Text (roman, italic; 400–700) | Merriweather Sans, version 2.001 | © 2019 The Merriweather Project Authors | "Merriweather" |
| Tidepool | Bikeshed Tidepool Display (500) | Fredoka, version 2.001 | © 2016 The Fredoka Project Authors | none |
| Tidepool | Bikeshed Tidepool Text (roman, italic; 400, 700) | Livvic, version 1.001 | © 2019 The Livvic Project Authors | none |
| Alpine | Bikeshed Alpine Display (500, 600) | Barlow Condensed, version 1.408 | © 2017 The Barlow Project Authors | none |
| Alpine | Bikeshed Alpine Text (roman, italic; 400, 700) | Barlow, version 1.408 | © 2017 The Barlow Project Authors | none |
| Orchard | Bikeshed Orchard Display (600–700) | Vollkorn, version 5.001 | © 2017 The Vollkorn Project Authors | none |
| Orchard | Bikeshed Orchard Text (roman, italic; 400–700) | Overpass, version 4.000 | © 2021 The Overpass Project Authors | none |
| Grain Field | Bikeshed Grain Field Display (roman, italic; 400–600) | Noto Serif Display, version 2.003 | © 2012 Google Inc. All Rights Reserved | none |
| Grain Field | Bikeshed Grain Field Text (roman, italic; 400–700) | Host Grotesk, version 1.003 | © 2023 The Host Grotesk Project Authors | none |
| Art Deco | Bikeshed Art Deco Display (400) | Poiret One, version 1.101 | © 2011 The Poiret One Project Authors | none |
| Art Deco | Bikeshed Art Deco Text (roman, italic; 400, 700) | Arvo, version 1.006 | © 2010-2013, Anton Koovit | "Arvo" |
| Art Deco | Bikeshed Art Deco Figures (figures only, set with the display face; 400) | Outfit, version 1.100 | © 2021 The Outfit Project Authors | none |
| Arcade Cabinet | Bikeshed Arcade Cabinet Display (400) | Jersey 10, version 1.001 | © 2023 The Soft Type Project Authors | none |
| Arcade Cabinet | Bikeshed Arcade Cabinet Text (roman, italic; 400, 700) | Chakra Petch, version 1.000 | © 2018 The Chakra Petch Project Authors | none |
| Arcade Cabinet | Bikeshed Arcade Cabinet Mono (400, 700) | Space Mono, version 1.003 | © 2016 The Space Mono Project Authors | none |
| Groovy | Bikeshed Groovy Display (400) | Shrikhand, version 1.001 | © 2015 Jonny Pinhorn | none |
| Groovy | Bikeshed Groovy Figures (figures only, set with the display face; 400) | Kanit, version 2.000 | © 2020 The Kanit Project Authors | none |
| Groovy | Bikeshed Groovy Text (roman, italic; 400, 700) | Kanit, version 2.000 | © 2020 The Kanit Project Authors | none |
| Desert Bloom | Bikeshed Desert Bloom Display (700–800) | Epilogue, version 2.112 | © 2020 The Epilogue Project Authors | none |
| Desert Bloom | Bikeshed Desert Bloom Text (roman, italic; 400–700) | Reddit Sans, version 1.014 (roman) and 1.013 (italic) | © 2020-2023, Reddit, Inc | none |
| Office Party | Bikeshed Office Party Display (600–800) | Gluten, version 1.300 | © 2020 The Gluten Project Authors | none |
| Office Party | Bikeshed Office Party Text (roman, italic; 400, 700, 800) | Sarabun, version 1.000 | © 2018 The Sarabun Project Authors | none |
| Pet Detective | Bikeshed Pet Detective Display (700–800) | Grandstander, version 1.200 | © 2020 The Grandstander Project Authors | none |
| Pet Detective | Bikeshed Pet Detective Text (roman, italic; 400–700) | Aleo, version 2.001 | © 2018 The Aleo Project Authors | none |
| Dot Matrix | Bikeshed Dot Matrix Display (700–900) | Doto, version 1.000 | © 2024 The Doto Project Authors | none |
| Dot Matrix | Bikeshed Dot Matrix Text (roman, italic; 400, 700) | Titillium Web, version 1.002 | © 2009-2011 by Accademia di Belle Arti di Urbino and students of MA course of Visual design | none |
| Dot Matrix | Bikeshed Dot Matrix Mono (400–600) | Azeret Mono, version 1.002 | © 2021 The Azeret Project Authors | none |
| Mid-Century | Bikeshed Mid-Century Display (400) | Fjalla One, version 1.002 | © 2012 The Fjalla One Project Authors | none |
| Mid-Century | Bikeshed Mid-Century Text (roman, italic; 400–700) | Josefin Sans, version 2.001 | © 2010 The Josefin Sans Project Authors | "Josefin Sans" |
| Guilloché | Bikeshed Guilloche Display (400–700) | Libre Bodoni, version 2.005 | © 2012 The Libre Bodoni Project Authors | none |
| Guilloché | Bikeshed Guilloche Text (roman, italic; 400, 700) | Alegreya Sans, version 2.004 | © 2013 The Alegreya Sans Project Authors | none |
| Topstitch | Bikeshed Topstitch Display (600–800) | Anybody, version 1.114 | © 2020 The Anybody Project Authors | none |
| Topstitch | Bikeshed Topstitch Text (roman, italic; 400–700) | Libre Franklin, version 3.000 | © 2020 The Libre Franklin Project Authors | none |
| Pink Tape | Bikeshed Pink Tape Display (400–700) | Libre Baskerville, version 2.005 | © 2012 The Libre Baskerville Project Authors | "Libre Baskerville" |
| Pink Tape | Bikeshed Pink Tape Text (roman, italic; 400–700) | EB Garamond, version 1.003 | © 2017 The EB Garamond Project Authors | none |
| Assay | Bikeshed Assay Display (500–700) | Geologica, version 1.010 | © 2020 The Geologisk Project Authors | none |
| Assay | Bikeshed Assay Text (roman, italic; 400, 700) | Be Vietnam Pro, version 1.002 | © 2021 The Be Vietnam Pro Project Authors | none |
| Stave | Bikeshed Stave Display (400) | Sorts Mill Goudy, version 3.101 | © 2010, Barry Schwartz | none |
| Stave | Bikeshed Stave Text (roman, italic; 400, 700) | Cardo, version 1.0451 | © 2002-2011, David J. Perry | none |
| Bingo | Bikeshed Bingo Display (400) | Titan One, version 1.001 | © 2011, Rodrigo Fuenzalida | "Titan" |
| Bingo | Bikeshed Bingo Text (roman, italic; 400–800) | Plus Jakarta Sans, version 2.071 | © 2020 The Plus Jakarta Sans Project Authors | none |
| Gingham | Bikeshed Gingham Display (700) | Corben, version 1.101 | © 2010, 2011 by vernon adams | "Corben" |
| Gingham | Bikeshed Gingham Text (roman, italic; 400–700) | Faustina, version 1.200 | © 2016 The Faustina Project Authors | none |
| Swiss Glitch | Bikeshed Swiss Glitch (roman, italic; 400–800, 400–700) | Schibsted Grotesk, version 1.100 | © 2023 The Schibsted-Grotesk Project Authors | none |
| Concrete | Bikeshed Concrete Display (700, 800, 900) | Darker Grotesque, version 1.000 | © 2019 The Darker Grotesque Project Authors | none |
| Concrete | Bikeshed Concrete Text (roman, italic; 400–700) | Chivo, version 2.002 | © 2019 The Chivo Project Authors | none |
| Variable Lab | Bikeshed Variable Lab Display (800) | Recursive, version 1.085 | © 2020 The Recursive Project Authors | none |
| Variable Lab | Bikeshed Variable Lab Text (roman, italic; 400–700) | Recursive, version 1.085 | © 2020 The Recursive Project Authors | none |
| Holo Foil | Bikeshed Holo Foil Display (400) | Michroma, version 1.100 | © 2011 The Michroma Project Authors | none |
| Holo Foil | Bikeshed Holo Foil Text (roman, italic; 400, 600, 700) | Prompt, version 1.001 | © 2015, Cadson Demak | none |
| Airmail | Bikeshed Airmail Display (400) | Bree Serif, version 1.002 | © 2011, TypeTogether (www.type-together.com) | "Bree" and "Bree Serif" |
| Airmail | Bikeshed Airmail Text (roman, italic; 400–700) | Alegreya, version 2.009 | © 2011 The Alegreya Project Authors | none |
| Apiary | Bikeshed Apiary Display (400) | Bevan, version 2.100 | © 2016 The Bevan Project Authors | none |
| Apiary | Bikeshed Apiary Text (roman, italic; 400–700) | Gelasio, version 1.008 | © 2022 The Gelasio Project Authors | none |
| Flash Sheet | Bikeshed Flash Sheet Display (700) | Passion One, version 1.002 | © 2011 Fontstage | "Passion" |
| Flash Sheet | Bikeshed Flash Sheet Text (roman, italic; 400–700) | Radio Canada, version 2.104 | © 2017 The Radio-Canada Project Authors | none |
| Endpaper | Bikeshed Endpaper Display (roman, italic; 400–700) | Ibarra Real Nova, version 2.000 | © 2007 The Ibarra Real Nova Project Authors | none |
| Endpaper | Bikeshed Endpaper Text (roman, italic; 400–700) | Ysabeau Office, version 2.002 | © 2023 The Ysabeau Project Authors | none |
| Lido | Bikeshed Lido Display (400) | Hammersmith One, version 1.003 | © 2011, Sorkin Type Co (www.sorkintype.com) | "Hammersmith" |
| Lido | Bikeshed Lido Text (roman, italic; 400–700) | Wix Madefor Text, version 3.100 | © 2023 The Wix Madefor Project Authors | none |
| Cut Beet | Bikeshed Cut Beet Display (800) | Sansita, version 1.006 | © 2016 The Sansita Project Authors | none |
| Cut Beet | Bikeshed Cut Beet Text (roman, italic; 400–700) | Familjen Grotesk, version 2.002 | © 2021 The Familjen Grotesk Project Authors | none |
| Vitrine | Bikeshed Vitrine Display (600) | Mona Sans, version 2.000 | © 2022 The Mona Sans Project Authors | "Mona" |
| Vitrine | Bikeshed Vitrine Text (roman, italic; 400–700) | Mona Sans, version 2.000 | © 2022 The Mona Sans Project Authors | "Mona" |
| Plié | Bikeshed Plie Display (900) | Elsie, version 1.002 | © 2010-2012 Alejandro Inler | "Elsie" |
| Plié | Bikeshed Plie Display (figures and currency signs only; 900) | Abril Fatface, version 1.001 | © 2011 TypeTogether | "Abril" and "Abril Fatface" |
| Plié | Bikeshed Plie Text (roman, italic; 400–700) | Asap, version 3.002 | © 2018 The Asap Project Authors | none |
| First Crack | Bikeshed First Crack Display (400) | Dela Gothic One, version 1.005 | © 2020 The Dela Gothic Project Authors | none |
| First Crack | Bikeshed First Crack Text (roman, italic; 400–700) | Andada Pro, version 3.003 | © 2011 The Andada Pro Project Authors | none |
| Hundred Watts | Bikeshed Hundred Watts Display (700) | Radio Canada Big, version 1.001 | © 2022 The Radio Canada Big Project Authors | none |
| Hundred Watts | Bikeshed Hundred Watts Text (roman, italic; 400, 700) | B612, version 1.008 | © 2012 The B612 Project Authors | none |
| Hundred Watts | Bikeshed Hundred Watts Text (round brackets only; 400, 700) | Radio Canada Big, version 1.001 | © 2022 The Radio Canada Big Project Authors | none |
| Squeegee | Bikeshed Squeegee Display (400) | Paytone One, version 1.002 | © 2011 The Paytone Project Authors | "Paytone" and "Paytone One" |
| Squeegee | Bikeshed Squeegee Text (roman, italic; 400, and 700 in roman) | Andika, version 6.101 | © 2004-2022 SIL International | "Andika" and "SIL" |
| Seven Ply | Bikeshed Seven Ply Display (900) | Londrina Solid, version 1.002 | © 2011 The Londrina Solid Authors | "Londrina Solid" |
| Seven Ply | Bikeshed Seven Ply Text (roman, italic; 400, 600) | Fira Sans, version 4.203 | © 2012-2015, The Mozilla Foundation and Telefonica S.A. | none |
| Run-Out | Bikeshed Run-Out Display (400) | Zen Tokyo Zoo, version 1.002 | © 2021 The TokyoZoo Project Authors | none |
| Run-Out | Bikeshed Run-Out Text (roman, italic; 400, 700) | Inria Sans, version 1.2 | © 2017 The Inria Sans Project Authors | none |
| Deep Button | Bikeshed Deep Button Display (400) | Caprasimo, version 1.001 | © 2023 The Caprasimo Project Authors | none |
| Deep Button | Bikeshed Deep Button Text (roman 400–700, italic 400) | Afacad, version 1.000 | © 2023 The Afacad Project Authors | none |
| Shear Line | Bikeshed Shear Line Display (400) | Krona One, version 1.003 | © 2011 Sorkin Type Co | "Krona" and "Krona One" |
| Shear Line | Bikeshed Shear Line Text (roman, italic; 400, and 700 in roman) | Cantarell, version 1.004 | © 2009 The Cantarell Project Authors | none |
| Lodestone | Bikeshed Lodestone Display (800) | Gabarito, version 1.000 | © 2023 The Gabarito Project Authors | none |
| Lodestone | Bikeshed Lodestone Text (roman 400–700, italic 400) | STIX Two Text, version 2.13 b171 | © 2001-2021 The STIX Fonts Project Authors | "TM Math" |
| Kingpin | Bikeshed Kingpin Display (400) | League Gothic, version 2.001 | © 2010 The League Gothic Project Authors | none |
| Kingpin | Bikeshed Kingpin Text (roman 400–700, italic 400) | Merriweather Sans, version 2.001 | © 2019 The Merriweather Project Authors | "Merriweather" |
| Spinnaker | Bikeshed Spinnaker Display (400) | Fugaz One, version 1.002 | © 2011 LatinoType Limitada | "Fugaz One" |
| Spinnaker | Bikeshed Spinnaker Text (roman 400–700, italic 400) | Source Sans 3, version 3.052 | © 2010-2020 Adobe | "Source" |
| Wet Edge | Bikeshed Wet Edge Display (400) | Chango, version 1.001 | © 2011 Fontstage | "Chango" |
| Wet Edge | Bikeshed Wet Edge Text (roman 400–700, italic 400) | DM Sans, version 4.004 | © 2014 The DM Sans Project Authors | none |

Where the upstream declares a Reserved Font Name, the OFL forbids a modified version to carry it; where it declares none, the rename is made for the same reason as Bikeshed Sans's. Each design's `fonts/OFL.txt` names the exact upstream files, the changes and the `tools/build-font.py` command that rebuilds each file byte for byte, followed by the upstream licence verbatim. **The OFL applies to the font files only** — it does not extend to the designs or any other part of this work.

### docs/acf/** and .claude/scripts/status-line.py

© Fibonacci Seven, LLC, under the Apache License 2.0: copies of files from [ACF Tools](https://github.com/fib7/acf-tools), relicensed under Apache-2.0 on 2026-10-28. `NOTICE` maps each copy to its upstream file and says which one differs from it.

---

## The licence gate

CI fails on any dependency outside this allowlist:

```
MIT · Apache-2.0 · ISC · BSD-2-Clause · BSD-3-Clause · 0BSD · MIT-0 ·
BlueOak-1.0.0 · CC0-1.0 · Unlicense
```

**Why it hard-fails rather than warns.** Apache-2.0 is one-way incompatible with GPLv2-only: a single GPLv2 transitive dependency makes the combined work undistributable under the licence this project claims. That has to surface on the pull request that introduces it, not at release, because by release the options are "rip it out" or "relicense the project".

**One scoped exception.** FSL-1.1-Apache-2.0 is accepted for Sentry's own packages, `sentry`, `@sentry/*` and `@sentry-internal/*`, and for nothing else ([ADR 0059](docs/architecture/adr/0059-errors-traces-and-releases-go-to-sentry-scrubbed.md)). It reaches the tree as Sentry's command-line tool: `@sentry/cli`, a dev dependency of the functions, and `sentry`, which `@sentry/node` depends on through its bundler plugins. It is a source-available licence that turns into Apache-2.0 two years after each release, and forbids only offering the tool as a competing service. Nothing a deployment runs loads it: the functions' build calls it to put debug ids in its files, and CI calls it to upload source maps.

Run it: `npm run check:licenses`.

---

## Direct dependencies

Every one is MIT, Apache-2.0 or ISC, but Sentry's command-line tool, under the exception above.

| Where | Package | Licence |
|---|---|---|
| app (runtime) | `dom-anchor-text-position`, `dom-anchor-text-quote` | MIT |
| app (runtime) | `firebase` | Apache-2.0 |
| app (runtime) | `html-to-image` | MIT |
| app (runtime) | `react`, `react-dom`, `react-router-dom` and the `react-router` it re-exports | MIT |
| app (runtime) | `@sentry/browser` | MIT |
| app (dev) | `@sentry/vite-plugin` | MIT |
| app (dev) | `vite`, `vitest`, `jsdom`, `@vitejs/plugin-react`, `@vitest/coverage-v8`, `@testing-library/react` | MIT |
| app (dev) | `typescript` | Apache-2.0 |
| functions | `adm-zip`, `cookie`, `mime-types` | MIT |
| functions | `firebase-admin` | Apache-2.0 |
| functions | `firebase-functions` | MIT |
| functions | `markdown-it`, `turndown`, `turndown-plugin-gfm` | MIT |
| functions | `resend` | MIT |
| functions | `@sentry/node`, `@sentry/profiling-node` | MIT |
| functions (dev) | `@sentry/cli` | FSL-1.1-Apache-2.0 |
| functions (lazy) | `react`, `react-dom`, `@react-email/components`, `@react-email/render` | MIT |
| functions (lazy, designs) | `@google/design.md`, built from upstream commit `db977b3c` and kept in `functions/vendor/design-md/`; its bundle carries its own dependencies, MIT and ISC, listed in `NOTICE` | Apache-2.0 |
| functions (lazy, designs) | `yaml`, pinned exactly | ISC |
| root (dev) | `@firebase/rules-unit-testing` | Apache-2.0 |
| root (dev) | `firebase-admin` | Apache-2.0 |
| root (dev) | `mime` | MIT |
| root (dev) | `playwright-core` — the opt-in end-to-end suite's browser driver, pinned exactly; it has no dependencies and downloads no browser | Apache-2.0 |

---

## Transitive tree

501 packages at the time of writing: 365 MIT, 74 Apache-2.0, 28 ISC, 18 BSD-3-Clause, 6 BSD-2-Clause, 4 BlueOak-1.0.0, and one each of 0BSD, MIT-0, CC-BY-4.0, Python-2.0 and a dual BSD/GPL.

Four of those are worth naming, because each is the kind of thing an automated scanner flags and a person then has to decide about:

| Package | Declared | Assessment |
|---|---|---|
| `node-forge` | `(BSD-3-Clause OR GPL-2.0)` | **Dual-licensed, and we take BSD-3-Clause.** A scanner reporting "GPL-2.0 found" here is reporting one half of an `OR`. Reached through the `firebase-admin` tree. |
| `caniuse-lite` | CC-BY-4.0 | A build-time browser-compatibility DATABASE, not code, and not redistributed. CC-BY requires attribution, which this line is. |
| `argparse` | Python-2.0 | A permissive licence, GPL-compatible and Apache-compatible. Reached through `markdown-it`. |
| `config-chain` | MIT, declared in the legacy `{type, url}` shape | MIT. It declares it in a form modern tooling reports as unparseable rather than as a problem. |

None is a blocker. All four are recorded here so that the next person to run a scanner has the answer already written down rather than having to derive it again.
