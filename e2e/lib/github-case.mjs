// SPDX-License-Identifier: Apache-2.0
// What the GitHub specs do as a person and wait for: a person signed in, a folder's page and its menus, connecting through the dialog and the fake's round trip, a push delivered as GitHub signs one, a credential planted beside a version, and a connection held still (SPEC §27).

/**
 * Shared by specs/functional/a43–a45 and a47–a49, which drive the stack's fake GitHub
 * (lib/github-fake.mjs) through the real pages. Kept apart from the fake
 * itself, which the aux process loads and which must never pull in a
 * browser or the Admin SDK.
 *
 * Every wait on a page is UI_MS, past Hosting's 60 s cut-off, so a stalled
 * function ends in its 504, never in a shorter wait.
 */

import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { precondition } from "./test.mjs";
import { browserSession } from "./session.mjs";
import { adminFor, readDoc } from "./admin.mjs";
import { settleStill } from "./assert.mjs";
import { hashModule } from "./bytes.mjs";

const SECOND = 1000;
/** A wait on what a page shows. */
export const UI_MS = 90 * SECOND;
/** A reconciler pass to start and settle: a trigger on the kick, GitHub asked as the App, the tree walked, a commit made. */
export const RECONCILE_MS = 240 * SECOND;
/** How long the connection, the branch and the documents must hold still before a step reads them. */
export const QUIET_MS = 8 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/pages/DocList.tsx folderMenu. */
export const CONNECT_ITEM = "Connect to GitHub…";
export const MANAGE_ITEM = "GitHub…";
/** app/src/components/GitHubDialog.tsx. */
export const connectTitle = (name) => `Connect “${name}” to GitHub`;
export const manageTitle = (name) => `“${name}” on GitHub`;
export const connectedLine = (name, repo, branch) => `${name} is connected to ${repo} on ${branch}.`;

/** A title as functions/src/lib/github/names.ts seeds a file name from it, for titles of ASCII letters, digits and spaces. */
export const seeded = (title, extension) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}${extension}`;

/** Shaped like a GitHub token, made here and now, so nothing token-shaped is ever committed. */
export const tokenShaped = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// --- a person, and the pages ----------------------------------------------------

/** Sign a cast account in through the UI, and give the case its session for Node calls. */
export async function person(ctx, account, name) {
  const u = await ctx.users.user({ name });
  await u.signInUi(account.email, account.password, { timeout: UI_MS });
  const s = await browserSession(u, { account, cutoffError: true, timeoutMs: 150 * SECOND });
  return { u, s };
}

export const folderActions = (u) => u.page.getByRole("button", { name: "Folder actions", exact: true });

/** The folder's page, loaded afresh, with its actions there. */
export async function openFolder(u, folderId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/folder/${encodeURIComponent(folderId)}`, { timeout: UI_MS });
  await folderActions(u).waitFor({ state: "visible", timeout: UI_MS });
}

/**
 * The open folder's own menu: {menu, labels}. The page offers a GitHub item
 * only once its GET /github has answered, which can be after the menu opens:
 * name the `item` the case expects, and the labels are read when it is there,
 * or when its wait runs out, so the caller's check says what was offered.
 */
export async function folderMenu(u, name, item = null) {
  await folderActions(u).click();
  const menu = u.page.getByRole("menu", { name: `Actions for ${name}` });
  await menu.waitFor({ state: "visible", timeout: UI_MS });
  if (item) await menu.getByRole("menuitem", { name: item, exact: true }).waitFor({ state: "visible", timeout: UI_MS }).catch(() => {});
  return { menu, labels: (await menu.getByRole("menuitem").allTextContents()).map((s) => s.trim()) };
}

/** A document's or a folder's card or row on the page, found by the link to it. */
export function itemOn(u, { docId, folderId }) {
  const href = docId ? `/d/${docId}` : `/folder/${folderId}`;
  return u.page.locator(".doc-card, .doc-row").filter({ has: u.page.locator(`a[href="${href}"]`) }).first();
}

/**
 * Choose `name` from an item's own Actions menu on the page, as a card or a
 * row: `title` is the document's title or the folder's name.
 *
 * The menu is opened as a person who has not asked for reduced motion opens
 * it, and reduced motion, which every case emulates, is put back after. With
 * it on, base.css gives every property a 0.01 ms transition, so a menu just
 * placed still reads at the document's corner when it focuses its first item
 * (app/src/components/Menu.tsx); on a page scrolled down, as one is to reach
 * a card below the fold, that focus scrolls the page to the top, and the
 * scroll closes the menu before anything in it can be pressed. That is the
 * app's, outside sync, and reported; it is not what these specs test. The
 * trigger is brought to the middle of the window first, and the scroll's
 * event let go by, so the click that opens the menu scrolls nothing.
 */
export async function chooseAction(u, which, title, name) {
  const item = itemOn(u, which);
  await item.waitFor({ state: "visible", timeout: UI_MS });
  const button = item.getByRole("button", { name: "Actions", exact: true });
  const menu = u.page.getByRole("menu", { name: `Actions for ${title}` });
  await u.page.emulateMedia({ reducedMotion: "no-preference" });
  try {
    await button.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await u.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await button.click();
    await menu.waitFor({ state: "visible", timeout: UI_MS });
    await menu.getByRole("menuitem", { name, exact: true }).click();
  } finally {
    await u.page.emulateMedia({ reducedMotion: "reduce" });
  }
}

/** A dialog, by its exact name. */
export const dialogOf = (u, title) => u.page.getByRole("dialog", { name: title, exact: true });

// --- connecting -----------------------------------------------------------------

/** A list of the connect window's (app/src/components/SearchList.tsx), by what it chooses: closed, a button that says what is chosen. */
export const listButton = (dialog, label) => dialog.getByRole("button", { name: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: `) });

/** Open such a list, once it has been read from GitHub, and answer its rows. */
export async function openList(dialog, label) {
  await listButton(dialog, label).click();
  const list = dialog.getByRole("listbox", { name: label, exact: true });
  await list.waitFor({ state: "visible", timeout: UI_MS });
  await dialog.getByText("Reading GitHub…", { exact: true }).waitFor({ state: "detached", timeout: UI_MS });
  return list.getByRole("option");
}

/**
 * Choose where a folder goes in the repository: the whole of it for "", a
 * folder the branch has from the list, and any other as a new folder, its
 * whole path typed as its name.
 */
export async function choosePath(dialog, name, path) {
  const label = `Path for ${name}`;
  const rows = await openList(dialog, label);
  const there = rows.filter({ has: dialog.page().getByText(path === "" ? "Whole repository" : path, { exact: true }) });
  if ((await there.count()) > 0) {
    await there.first().click();
    return;
  }
  await rows.filter({ hasText: "New folder…" }).click();
  await dialog.getByRole("textbox", { name: "New folder's name", exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Use this folder", exact: true }).click();
  await dialog.getByRole("button", { name: `${label}: ${path} (new folder)`, exact: true }).waitFor({ timeout: UI_MS });
}

/**
 * Connect a folder the signed-in owner holds, as a person does: GitHub's
 * account signed in in this browser, the folder's menu, the fake's round
 * trip, the repository and the path, Who can read it, Connect, and Done once
 * the dialog says the folder is connected, which it does once the reconciler
 * has marked the tree. Answers the Confirm step's question about the
 * branch's rules, as the page asked it: {status, json}.
 */
export async function connectFolder(u, fake, sid, { folderId, name, repoId, repo, path, branch = "main", reconcileMs = RECONCILE_MS }) {
  await fake.signIn(u, sid);
  await openFolder(u, folderId);
  const { menu, labels } = await folderMenu(u, name, CONNECT_ITEM);
  precondition(labels.includes(CONNECT_ITEM), `the owner's menu offers ${CONNECT_ITEM}: ${JSON.stringify(labels)}`);
  await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
  const dialog = dialogOf(u, connectTitle(name));
  const posts = u.capture({ paths: ["/github"] });
  let ruled;
  try {
    await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
    const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    precondition(finished.status === 200, `finish: ${finished.status}`);
    await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByLabel("Repository", { exact: true }).selectOption(String(repoId));
    await choosePath(dialog, name, path);
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
    const asked = await posts.waitFor({ path: "/github", op: "branch" }, { timeout: UI_MS });
    ruled = { status: asked.status, json: asked.json };
    await dialog.getByRole("button", { name: "Connect", exact: true }).click();
    const connected = await posts.waitFor({ path: "/github", op: "connect" }, { timeout: UI_MS });
    precondition(connected.status === 200, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
  } finally {
    posts.stop();
  }
  await dialog.getByRole("status").filter({ hasText: connectedLine(name, repo, branch) }).waitFor({ timeout: reconcileMs });
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  return ruled;
}

// --- GitHub's side ----------------------------------------------------------------

/** Forty zeros: the head a push names for a branch it deleted, as GitHub sends it. */
export const NO_COMMIT = "0".repeat(40);

/**
 * A push delivered to the App's webhook as GitHub delivers one: the event's
 * payload for `branch` of the repository, `before` and `after` the heads it
 * moved between (`after` forty zeros and `deleted` for a branch deleted),
 * `sender` the login that pushed, signed with HMAC-SHA256 over its exact
 * bytes with the stack's webhook secret in X-Hub-Signature-256, under a
 * fresh delivery id, as a43 signs one. The fake's control port changes the
 * branch; this tells the function it changed, so the connection is kicked
 * and keeps who pushed which head (`lastPush`). Answers the delivery id,
 * once the function took it with its 202.
 */
export async function deliverPush(ctx, fake, { repoId, installationId, fullName, branch = "main", before, after, login, deleted = false }) {
  for (const [k, v] of Object.entries({ before, after })) if (typeof v !== "string" || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v)) throw new TypeError(`deliverPush: ${k} is a commit's full sha, SHA-1 or SHA-256, got ${JSON.stringify(v)}`);
  const raw = Buffer.from(JSON.stringify({
    ref: `refs/heads/${branch}`,
    before,
    after,
    created: false,
    deleted,
    forced: false,
    repository: { id: repoId, full_name: fullName },
    installation: { id: installationId },
    sender: { login },
  }));
  const id = randomUUID();
  const hook = ctx.http({ actor: "github", cutoffError: true, timeoutMs: 150 * SECOND });
  const r = await hook.post("/github/webhook", {
    body: raw,
    headers: {
      "content-type": "application/json",
      "x-github-event": "push",
      "x-github-delivery": id,
      "x-hub-signature-256": `sha256=${createHmac("sha256", fake.webhookSecret()).update(raw).digest("hex")}`,
    },
  });
  precondition(r.status === 202, `the push's delivery: ${r.status}`);
  return id;
}

/**
 * A pull request's event delivered to the App's webhook as GitHub delivers
 * one, signed as `deliverPush` signs a push: `action` (closed, reopened and
 * the like) on pull request `number`, from `head`, a branch of the
 * repository itself, into `base`, `merged` whether it was merged, closed at
 * `closedAt` (ISO 8601, now by default) when it was, by `login`, a bot when
 * `bot` is set. The fake's control port closes or merges the pull request;
 * this tells the function it changed, which kicks the connection and records
 * who closed it and when. Answers the delivery id, once the function took it
 * with its 202.
 */
export async function deliverPullRequest(ctx, fake, { repoId, installationId, fullName, number, action = "closed", merged = false, base = "main", head, login, bot = false, closedAt }) {
  if (!Number.isSafeInteger(number) || number <= 0) throw new TypeError(`deliverPullRequest: a pull request's number, got ${JSON.stringify(number)}`);
  if (typeof head !== "string" || head === "") throw new TypeError(`deliverPullRequest: head is the branch the pull request is from, got ${JSON.stringify(head)}`);
  const raw = Buffer.from(JSON.stringify({
    action,
    number,
    pull_request: { number, merged, closed_at: action === "closed" ? closedAt ?? new Date().toISOString() : null, head: { ref: head, repo: { id: repoId } }, base: { ref: base } },
    repository: { id: repoId, full_name: fullName },
    installation: { id: installationId },
    sender: { login, type: bot ? "Bot" : "User" },
  }));
  const id = randomUUID();
  const hook = ctx.http({ actor: "github", cutoffError: true, timeoutMs: 150 * SECOND });
  const r = await hook.post("/github/webhook", {
    body: raw,
    headers: {
      "content-type": "application/json",
      "x-github-event": "pull_request",
      "x-github-delivery": id,
      "x-hub-signature-256": `sha256=${createHmac("sha256", fake.webhookSecret()).update(raw).digest("hex")}`,
    },
  });
  precondition(r.status === 202, `the pull request's delivery: ${r.status}`);
  return id;
}

// --- records --------------------------------------------------------------------

/**
 * Put `bytes` at `rel` in a published version, beside what publishing let
 * through, as a version made before publishing refused it would hold it:
 * publishing refuses a credential (SPEC §26), so a case that needs one in a
 * synced document plants it here. The file is stored once, named by its
 * digest, and the version's content hash, size and count are worked out
 * again over the new file list with the tree's own hash (SPEC §9.1). `rel`
 * must already be among the version's files.
 */
export async function plantFile(target, docId, rel, bytes, { versionId = "v1" } = {}) {
  const { db, bucket } = adminFor(target);
  const ref = db.doc(`docs/${docId}/versions/${versionId}`);
  const v = (await ref.get()).data();
  const at = Array.isArray(v?.files) ? v.files.indexOf(rel) : -1;
  precondition(v?.layout === "blobs" && v?.hashVersion === 2 && at >= 0, `the version stores its files once per document, hashes its file list, and lists ${rel}: ${JSON.stringify([v?.layout, v?.hashVersion, v?.files])}`);
  await bucket.file(`docs/${docId}/blobs/${sha256(bytes)}`).save(bytes, { resumable: false });
  const hashes = [...v.hashes];
  const sizes = [...v.sizes];
  hashes[at] = sha256(bytes);
  sizes[at] = bytes.length;
  const { hashBundleListing } = await hashModule(target);
  const { contentHash, fileCount, bytes: total } = hashBundleListing(v.files.map((path, i) => ({ rel: path, size: sizes[i], sha256: hashes[i] })));
  await ref.update({ hashes, sizes, contentHash, fileCount, bytes: total });
}

/**
 * Until the connection holds still: no pass holding its lease or asked to
 * loop, no write-ahead record waiting, and the branch's head, the
 * connection's state and every document's status unchanged for `quietMs`.
 * Answers {conn, hist, docs} as they last read.
 */
export async function settled(ctx, target, fake, sid, repoId, conn, docIds, what, { quietMs = QUIET_MS, deadlineMs = RECONCILE_MS } = {}) {
  return settleStill(async () => {
    const [c, hist, ...docs] = await Promise.all([readDoc(target, `githubConnections/${conn}`), fake.history(sid, repoId), ...docIds.map((id) => readDoc(target, `docs/${id}`))]);
    const busy = Boolean(c?.lease) || c?.dirty === true || c?.pending !== undefined;
    return { busy, conn: c, hist, docs };
  }, {
    quietMs,
    deadlineMs,
    what,
    // Busy never holds still, so a pass under way is always waited out.
    key: (v) => (v.busy ? `busy ${randomBytes(4).toString("hex")}` : JSON.stringify([v.hist.head, v.conn?.state ?? null, v.conn?.reason ?? null, v.docs.map((d) => d?.sync ?? null)])),
    step: (line) => ctx.step(line),
  });
}
