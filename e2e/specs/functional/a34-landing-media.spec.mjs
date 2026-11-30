// SPDX-License-Identifier: Apache-2.0
// A34 The landing story on a stack: the player renders, and its film, captions and poster answer from the stack itself (SPEC §7, §12).

/**
 * On a stack started with `--landing-media <dir>` (capability
 * `landing-media`), the app is built with VITE_LANDING_MEDIA_BASE_URL set
 * to the stack's own `/e2e-media`, and the three files are copied there.
 *
 *   A34.1  signed out, `/` renders the story: a <video controls> labelled by
 *          its heading, its src the stack's mp4 and its poster the stack's
 *          poster, with an English captions <track> on the stack's vtt, and
 *          neither of the player's failure notices
 *   A34.2  over HTTP, the mp4, the vtt and the poster each answer 200 with
 *          their media type, and with exactly the bytes `--landing-media`
 *          named (the sha256 the stack recorded at its start)
 *   A34.3  in the browser, the video's metadata loads from the stack (a
 *          duration) and the captions track loads cues, when the browser
 *          can decode H.264; a browser that cannot is noted, not judged
 *
 * The Hosting emulator answers a Range request with the whole file (200),
 * where a deployment's media host answers 206; Chromium plays either, so
 * nothing here depends on it.
 *
 * Negative controls, each a copy of this spec with a bug planted, run
 * attached with --spec-file and seen red: the page's captions answering 404
 * (A34.1, its notice), the stack serving another file's bytes for the vtt
 * (A34.2), and the film answering 404 (A34.3).
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { answered, currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { eventually } from "../../lib/assert.mjs";
import { measure } from "../../lib/evidence.mjs";

const target = currentTarget();

const SECOND = 1000;
const CASE_MS = 180 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 3 * CASE_MS;
const LOCAL = { tiers: ["local"], needs: ["landing-media"], timeoutMs: CASE_MS, inconclusiveOnRequestStall: true };

/** lib/options.mjs E2E_LANDING_MEDIA_PATH, the one value the build variable may take on a stack. */
const MEDIA = "/e2e-media";
const FILES = [
  { name: "bikeshed-explainer.mp4", type: /^video\/mp4\b/ },
  { name: "bikeshed-explainer.vtt", type: /^text\/vtt\b/ },
  { name: "poster.webp", type: /^image\/webp\b/ },
];
/** app/src/pages/LandingVideo.tsx: the player's two notices. */
const VIDEO_FAILED = "The video couldn’t load.";
const CAPTIONS_FAILED = "Captions couldn’t load.";

/** What the stack recorded of each file at its start: {name: {bytes, sha256}}. */
function recorded() {
  const rec = JSON.parse(readFileSync(join(target.stack.stackDir, "stack.json"), "utf8"));
  precondition(rec.landingMedia?.files?.length === FILES.length, "the stack recorded its landing media");
  return Object.fromEntries(rec.landingMedia.files.map((f) => [f.name, f]));
}

/** The player as the landing page draws it. */
function player(u) {
  return u.page.evaluate(() => {
    const v = document.querySelector(".landing-story video.landing-video");
    if (!v) return null;
    const t = v.querySelector("track");
    const box = v.getBoundingClientRect();
    return {
      src: v.getAttribute("src"),
      poster: v.getAttribute("poster"),
      controls: v.controls,
      label: document.getElementById(v.getAttribute("aria-labelledby") ?? "")?.textContent?.trim() ?? null,
      width: Math.round(box.width),
      height: Math.round(box.height),
      track: t ? { kind: t.kind, src: t.getAttribute("src"), srclang: t.srclang, label: t.label, isDefault: t.default } : null,
      notices: Array.from(document.querySelectorAll(".landing-story .landing-media-notice")).map((p) => p.textContent.trim()),
    };
  });
}

// --- A34.1 ----------------------------------------------------------------------

scenario("A34.1 signed out, / renders the story's player on the stack's own mp4, poster and English captions, with no failure notice", LOCAL, async (ctx) => {
  const u = await ctx.users.user({ name: "visitor" });
  await u.goto("/");
  await u.page.locator(".landing").waitFor({ state: "visible", timeout: 30 * SECOND });
  precondition(!(await u.sessionCookie()), "the visitor is signed out");
  const story = u.page.locator(".landing-story");
  await story.scrollIntoViewIfNeeded({ timeout: 30 * SECOND });
  const p = await eventually(async () => {
    const s = await player(u);
    return s && s.track ? s : false;
  }, { timeout: 15 * SECOND, message: "the player and its captions track" });
  ctx.ev.json("player", p);
  assert.deepEqual(
    { src: p.src, poster: p.poster, controls: p.controls, label: p.label, track: p.track },
    {
      src: `${MEDIA}/bikeshed-explainer.mp4`,
      poster: `${MEDIA}/poster.webp`,
      controls: true,
      label: "See how Bikeshed works",
      track: { kind: "captions", src: `${MEDIA}/bikeshed-explainer.vtt`, srclang: "en", label: "English", isDefault: true },
    },
    "the landing player",
  );
  assert.ok(p.width >= 200 && p.height >= 100, `the player has a size on screen: ${p.width} × ${p.height}`);
  assert.deepEqual(p.notices, [], "no failure notice under the player");
});

// --- A34.2 ----------------------------------------------------------------------

scenario("A34.2 the mp4, the vtt and the poster each answer 200 from the stack with their media type and exactly the bytes --landing-media named", LOCAL, async (ctx) => {
  const want = recorded();
  const http = ctx.http({ actor: "visitor", cutoffError: true, timeoutMs: 120 * SECOND });
  for (const f of FILES) {
    ctx.step(`GET ${MEDIA}/${f.name}`);
    const r = answered(await http.get(`${MEDIA}/${f.name}`), `GET ${MEDIA}/${f.name}`);
    const bytes = r.buffer;
    const got = { status: r.status, type: f.type.test(String(r.headers.get("content-type") ?? "")), bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
    measure(ctx, "landing-media", { file: f.name, status: r.status, contentType: r.headers.get("content-type"), bytes: bytes.length });
    assert.deepEqual(got, { status: 200, type: true, bytes: want[f.name].bytes, sha256: want[f.name].sha256 }, `${f.name} as the stack serves it (content-type ${r.headers.get("content-type")})`);
  }
  const vtt = await http.get(`${MEDIA}/bikeshed-explainer.vtt`);
  assert.match(vtt.text, /^WEBVTT/, "the captions file is WebVTT");
});

// --- A34.3 ----------------------------------------------------------------------

scenario("A34.3 in the browser the film's metadata loads from the stack and the captions track loads its cues (when the browser decodes H.264)", LOCAL, async (ctx) => {
  const u = await ctx.users.user({ name: "viewer" });
  await u.goto("/");
  await u.page.locator(".landing-story video.landing-video").waitFor({ state: "attached", timeout: 30 * SECOND });
  const decodes = await u.page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'));
  ctx.step(`canPlayType(H.264): ${JSON.stringify(decodes)}`);
  const mark = u.responseMark();
  const got = await u.page.evaluate(async () => {
    const v = document.querySelector(".landing-story video.landing-video");
    const track = v.querySelector("track");
    // preload="none" waits for the person; ask for the metadata as Play would.
    v.preload = "metadata";
    v.load();
    const meta = await new Promise((resolve) => {
      const done = (what) => resolve({ what, duration: v.duration, error: v.error ? v.error.code : null, width: v.videoWidth, height: v.videoHeight });
      v.addEventListener("loadedmetadata", () => done("loadedmetadata"), { once: true });
      v.addEventListener("error", () => done("error"), { once: true });
      setTimeout(() => done("timeout"), 20_000);
    });
    track.track.mode = "showing";
    const cues = await new Promise((resolve) => {
      const read = () => resolve({ readyState: track.readyState, cues: track.track.cues ? track.track.cues.length : null });
      if (track.readyState === 2) return read();
      track.addEventListener("load", read, { once: true });
      track.addEventListener("error", read, { once: true });
      setTimeout(read, 10_000);
    });
    return { meta, cues };
  });
  ctx.ev.json("media-load", { decodes, ...got });
  measure(ctx, "landing-media", { browser: "chromium", decodes, ...got.meta, trackReadyState: got.cues.readyState, cues: got.cues.cues });
  const mp4 = u.findResponses((e) => e.path === `${MEDIA}/bikeshed-explainer.mp4`, { since: mark });
  assert.ok(mp4.length > 0 && mp4.every((e) => e.status === 200 || e.status === 206), `the page fetched the film from the stack: ${JSON.stringify(mp4.map((e) => e.status))}`);
  assert.deepEqual({ readyState: got.cues.readyState, some: (got.cues.cues ?? 0) > 0 }, { readyState: 2, some: true }, `the captions track loaded cues: ${JSON.stringify(got.cues)}`);
  if (!decodes) {
    ctx.step("this browser does not decode H.264: the film's metadata is noted, not judged");
    return;
  }
  assert.deepEqual({ what: got.meta.what, error: got.meta.error }, { what: "loadedmetadata", error: null }, `the film's metadata: ${JSON.stringify(got.meta)}`);
  assert.ok(got.meta.duration > 1 && got.meta.width > 0, `a film with a duration and a picture: ${JSON.stringify(got.meta)}`);
  const notices = await u.page.locator(".landing-story .landing-media-notice").allInnerTexts();
  assert.ok(!notices.some((n) => n.includes(VIDEO_FAILED) || n.includes(CAPTIONS_FAILED)), `no failure notice: ${JSON.stringify(notices)}`);
});
