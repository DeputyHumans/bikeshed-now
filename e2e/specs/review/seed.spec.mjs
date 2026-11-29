// SPDX-License-Identifier: Apache-2.0
// Seed a review stack: fixed logins, the built-in catalogue in its folders, public, with covers, and sample documents (SPEC §12, §26).

/*
 * No suite runs this: `stack up --review` stages a copy under the stack's
 * directory and runs it attached (lib/review.mjs). It leaves review.json
 * beside stack.json, which `stack logins <runId>` prints. Every account it
 * makes is at a fixed example.com address with the review password
 * (accounts.mjs reviewPassword), so a person can sign in without reading it.
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { currentTarget, scenario, untilLanded } from "../../lib/test.mjs";
import { E2E_SUPERADMIN, castFixed, reviewPassword } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { runOperator } from "../../lib/operator.mjs";
import { chromeCandidates } from "../../lib/browser.mjs";
import { REVIEW_FILE, authOobUrl } from "../../lib/review.mjs";

const target = currentTarget();

/** The people of a review stack, in the order the table lists them. */
const PEOPLE = [
  { role: "superadmin", label: "Superadmin", email: E2E_SUPERADMIN },
  { role: "pat", label: "Pat", email: "pat@example.com" },
  { role: "sam", label: "Sam", email: "sam@example.com" },
];

scenario("review seed: fixed logins, the catalogue in Built in, public, with covers, and sample documents", { tiers: ["local"], timeoutMs: 1_800_000 }, async (ctx) => {
  const password = reviewPassword();
  const people = {};
  const sessions = {};
  for (const p of PEOPLE) {
    people[p.role] = await castFixed(target, { role: p.role, email: p.email, password });
    sessions[p.role] = (await untilLanded(ctx, `POST /session (${p.role})`, () => openSession(target, people[p.role], { cutoffError: true }), null)).out;
  }
  const keeper = people.superadmin.email;

  ctx.step("the operator publishes the catalogue into its platform folders, kept by the superadmin");
  const pub = await runOperator(target, "publish-catalogue.mjs", ["--account", keeper, "--owner", keeper, "--superadmins", keeper, "--project", target.projectId, "--bucket", target.bucket], { timeoutMs: 1_800_000 });
  ctx.ev.text("publish-catalogue", `${pub.stdout ?? ""}\n${pub.stderr ?? ""}`);
  assert.equal(pub.code, 0, `publish-catalogue: ${String(pub.stderr ?? "").slice(-800)}`);

  ctx.step("the superadmin opens both Built in folders, and every built-in, to everyone");
  const sa = ctx.mcp({ token: (await mintToken(sessions.superadmin, { name: "keeper", channel: "mcp" })).token, actor: "superadmin-mcp" });
  await sa.initialize();
  const out = String(pub.stdout ?? "");
  const roots = [...out.matchAll(/bikeshed visibility folder (\S+) public/g)].map((m) => m[1]);
  assert.equal(roots.length, 2, `the catalogue printed ${roots.length} roots`);
  for (const id of roots) {
    const r = await sa.call("set_folder_visibility", { id, visibility: "public" });
    assert.ok(!r.isError, `${id}: ${JSON.stringify(r.json ?? r.text).slice(0, 300)}`);
  }
  const builtIns = [...out.matchAll(/bikeshed visibility (?!folder )(\S+) public/g)].map((m) => m[1]);
  assert.ok(builtIns.length > 0, "the catalogue printed no built-ins");
  for (const id of builtIns) {
    const r = await sa.call("set_document_visibility", { id, visibility: "public" });
    assert.ok(!r.isError, `${id}: ${JSON.stringify(r.json ?? r.text).slice(0, 300)}`);
  }

  ctx.step("the operator captures every built-in's cover in a headless browser and uploads it as the superadmin, and a second run owes nothing");
  const coverToken = await mintToken(sessions.superadmin, { name: "cover capture", channel: "cli" });
  // The operator's HOME is the stack's, where no browser cache is: hand it the harness's own browser.
  const chrome = chromeCandidates().find((c) => c.executablePath)?.executablePath;
  const coverEnv = { BIKESHED_TOKEN: coverToken.token, ...(chrome ? { BIKESHED_CHROME: chrome } : {}) };
  const covers = await runOperator(target, "capture-covers.mjs", ["--origin", target.origin], { timeoutMs: 900_000, env: coverEnv });
  ctx.ev.text("capture-covers", `${covers.stdout ?? ""}\n${covers.stderr ?? ""}`);
  assert.equal(covers.code, 0, `capture-covers: ${String(covers.stderr ?? "").slice(-800)}`);
  const captured = JSON.parse(covers.stdout);
  assert.equal(captured.failed.length, 0, JSON.stringify(captured.failed));
  assert.equal(captured.stored + captured.skipped.length, captured.owed, JSON.stringify(captured));
  assert.equal(captured.owed, builtIns.length, "a fresh catalogue owes every built-in a cover");
  const again = await runOperator(target, "capture-covers.mjs", ["--origin", target.origin, "--no-build"], { timeoutMs: 300_000, env: coverEnv });
  assert.equal(again.code, 0, `capture-covers again: ${String(again.stderr ?? "").slice(-800)}`);
  assert.equal(JSON.parse(again.stdout).owed, captured.skipped.length, "a second run owes only what the first could not capture");

  ctx.step("Sam shares a team template with Pat, in a Templates folder");
  const sam = ctx.mcp({ token: (await mintToken(sessions.sam, { name: "sam", channel: "mcp" })).token, actor: "sam-mcp" });
  await sam.initialize();
  const folder = await sam.call("create_folder", { name: "Team templates", space: "templates" });
  assert.ok(!folder.isError, JSON.stringify(folder.json ?? folder.text));
  const weekly = await sam.call("publish_document", {
    title: "Weekly update (our team)",
    kind: "template",
    folder: folder.json.folderId,
    content: "# Weekly update: week of <date>\n\nFor the team and the founders, every Friday: what shipped, what is next, what is blocked, and what we need.\n\n## Shipped\n\n- One line per item, with a link to it.\n\n## Next\n\n- What starts on Monday, and who owns it.\n\n## Blocked\n\n- What is stuck, on whom, since when.\n\n## Asks\n\n- What we need from the founders.\n",
    files: [{ path: "AGENTS.md", content: "# Instructions for agents\n\n## Making a document from this template\n\n- Ask for the week and what shipped; link every item.\n- Never call anything shipped that is not live.\n\n## Working on a document made from it\n\n- Keep the four headings in this order.\n" }],
  });
  assert.ok(!weekly.isError, JSON.stringify(weekly.json ?? weekly.text));
  const shared = await sam.call("set_folder_access", { id: folder.json.folderId, add: [{ principal: people.pat.email, role: "viewer" }] });
  assert.ok(!shared.isError, JSON.stringify(shared.json ?? shared.text));

  ctx.step("Pat has two documents to dress: an invoice made from the built-in template in a vibrant design, and a Markdown note in none");
  const patCli = await mintToken(sessions.pat, { name: "review agent", channel: "cli" });
  const patMcp = await mintToken(sessions.pat, { name: "review agent mcp", channel: "mcp" });
  const pm = ctx.mcp({ token: patMcp.token, actor: "pat-mcp" });
  await pm.initialize();
  const invoice = await pm.call("publish_document", { title: "Invoice, Harbor & Pine Bakery", template: "template-invoice", design: "design-nightglow", id: "harbor-pine-bakery-invoice" });
  assert.ok(!invoice.isError, JSON.stringify(invoice.json ?? invoice.text).slice(0, 600));
  const note = await pm.call("publish_document", {
    title: "Kitchen refit: where we are",
    id: "kitchen-refit-where-we-are",
    content: "# Kitchen refit: where we are\n\nFor the bakery's owners, ahead of Thursday's walk-through. The ovens are in; the extraction hood is two weeks late, and that moves the reopening.\n\n## What is done\n\n- Both deck ovens installed and signed off.\n- New prep benches and the walk-in cooler.\n- Floor drains relaid; the inspector passed them on Monday.\n\n## What is late\n\n> The hood's maker says the 14th. We have heard a date from them twice before.\n\n| Item | Was due | Now | Effect |\n|---|---|---|---|\n| Extraction hood | Dec 1 | Dec 14 | Reopening moves a week |\n| Tiling behind the line | Dec 3 | Dec 16 | After the hood |\n| Final inspection | Dec 8 | Dec 18 | Booked, can move |\n\n## What we need from you\n\n1. A yes to reopening on **December 21**.\n2. Whether to run the café counter alone the week before.\n\n---\n\nQuestions to Pat, any day before Thursday.\n",
  });
  assert.ok(!note.isError, JSON.stringify(note.json ?? note.text).slice(0, 600));
  const keeperMcp = await mintToken(sessions.superadmin, { name: "keeper agent", channel: "mcp" });

  const stackDir = target.stack?.stackDir;
  assert.ok(stackDir, "the target names no stack directory to leave review.json in");
  const review = {
    runId: target.runId,
    origin: target.origin,
    mailpitUrl: target.mail?.mailpitUrl ?? null,
    authOobUrl: authOobUrl(target.stack.ports.auth, target.projectId),
    accounts: PEOPLE.map((p) => ({ role: p.role, label: p.label, email: people[p.role].email, password })),
    tokens: { patCli: patCli.token, patMcp: patMcp.token, superadminMcp: keeperMcp.token },
    links: [
      { label: "Pat's invoice, in a vibrant design", url: `${target.origin}/d/${invoice.json.docId}` },
      { label: "Pat's Markdown note, in no design", url: `${target.origin}/d/${note.json.docId}` },
      { label: "Sam's Team templates, shared with Pat", url: `${target.origin}/folder/${folder.json.folderId}` },
      { label: "Templates, signed out", url: `${target.origin}/templates` },
      { label: "Design systems, signed out", url: `${target.origin}/designs` },
    ],
    builtInRoots: roots,
    builtIns,
    seededAt: new Date().toISOString(),
  };
  writeFileSync(join(stackDir, REVIEW_FILE), JSON.stringify(review, null, 2) + "\n");
  ctx.step(`wrote ${REVIEW_FILE} beside the stack's record`);
});
