# 0047 — Artboards download as images

**Status** Accepted · **Spec** §6d, §20

## Context

Bikeshed's built-in catalogue gains templates whose worth is an image of an exact size: social posts, ad sets, phone and web app screens. Their people review them in Bikeshed, as they review any document, but what they finally need is a PNG of each, at the size the platform takes, to post or upload. The viewer already exported one id-bearing section at a time as PNG, at the reader's viewport and a chosen scale, which gives an image of whatever size the section happens to render at, one at a time.

## Decision

A document marks an artboard with `data-artboard="WxH"` on the element, and names it with `data-title` or a heading (SPEC §6d). Two or more page as slides. The image export lists a document's artboards when it has any, as **Download images…**, and renders each from the same inert, undecorated copy every PNG export uses, with its width and height pinned to the declared size and nothing scaling it, at 1× or 2×. One downloads as a PNG; several as one stored zip written in the app (`export/zip.ts`), because images do not compress further and the app's dependency budget is spent. The deployment's marking is stamped as on any image export.

## Consequences

- An agent making a social set writes ordinary HTML in the design's vocabulary with one attribute per artboard, and the person downloads every image in one go.
- The rendering is html-to-image's in the reader's browser, as covers and image exports already are, so a font or an effect it cannot draw is missing from the image too. Chromium and WebKit are checked; a server-side renderer is not built.
- A document's own `data-artboard` attributes mean something now. An element of a size outside 16 to 4096 pixels, or with a malformed value, is ignored rather than refused.

## What would change this

Reverse if a renderer that matches the reader's view stops being available in the browser (html-to-image is dropped, or a browser stops letting a page draw its own same-origin content to a canvas), or if people need formats the browser cannot encode (CMYK, PDF/X for print): then images are rendered by a server-side browser instead, behind the same attribute.
