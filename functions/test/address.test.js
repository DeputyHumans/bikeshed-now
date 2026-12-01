// SPDX-License-Identifier: Apache-2.0
// A request's document id becomes the document's own once, and the compiler refuses one that has not (SPEC §4).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const ts = require("typescript");
const { fakeFirestore } = require("./fakes");
const { addressOf, docRef, docUrl, publicRef, recordAddress, resolveDoc, resolveDocById, resolveDocWith } = require("../lib/lib/address.js");

/** A fake Firestore that says which documents were asked for, and how many round trips that took. */
function watched(initial) {
  const { db } = fakeFirestore(initial);
  const asked = [];
  let trips = 0;
  const collection = db.collection;
  db.collection = (name) => {
    const c = collection(name);
    return { ...c, doc: (id) => { asked.push(`${name}/${id}`); const r = c.doc(id); const get = r.get; r.get = () => { trips += 1; return get(); }; return r; } };
  };
  const getAll = db.getAll;
  db.getAll = (...refs) => { trips += 1; return getAll(...refs); };
  return { db, asked, trips: () => trips };
}

test("resolveDoc finds a document by its id, and hands back that id with the snapshot it read", async () => {
  const { db, trips } = watched({ "docs/q3-plan": { title: "Q3 plan" } });
  const found = await resolveDoc(db, "q3-plan");
  assert.equal(found.id, "q3-plan");
  assert.equal(found.ref.path, "docs/q3-plan");
  assert.equal(found.snap.data().title, "Q3 plan");
  assert.equal(trips(), 1, "one read finds it");
  assert.equal(await resolveDoc(db, "nothing-here"), null);
});

test("resolveDoc asks Firestore nothing for a string no document can be called", async () => {
  const { db, asked } = watched({});
  for (const raw of ["", "a/b", ".", "..", "__name__", "x".repeat(1501), undefined, null, 7, ["a"], { id: "a" }]) {
    assert.equal(await resolveDoc(db, raw), null, `resolved ${JSON.stringify(raw)}`);
  }
  assert.deepEqual(asked, []);
});

test("resolveDoc still finds the documents isValidDocId would refuse to name now", async () => {
  // A taken slug of sixty characters gets a seven-character suffix, slugify can
  // cut a long title at a hyphen, and the operator's publish takes any --doc.
  // Each of those documents exists, so each must go on resolving.
  const suffixed = `${"a".repeat(60)}-k3x9qa`;
  const cut = `${"b".repeat(59)}-`;
  const operator = "Release_Notes";
  const { db } = watched({ [`docs/${suffixed}`]: {}, [`docs/${cut}`]: {}, [`docs/${operator}`]: {} });
  for (const id of [suffixed, cut, operator]) assert.equal((await resolveDoc(db, id))?.id, id);
});

test("resolveDocWith reads the record beside the document in the same round trip, found or not", async () => {
  const grant = (ref) => ref.collection("linkGrants").doc("u1");
  const { db, trips } = watched({ "docs/d1": { title: "D" }, "docs/d1/linkGrants/u1": { token: "t" } });
  const found = await resolveDocWith(db, "d1", grant);
  assert.equal(found.doc.id, "d1");
  assert.equal(found.beside.data().token, "t");
  assert.equal(trips(), 1);
  assert.equal(await resolveDocWith(db, "absent", grant), null);
  assert.equal(trips(), 2, "an absent id costs the same one round trip");
});

// --- Every address a document has had -------------------------------------------

/** `plan` at `q3-plan`, having been at `old-plan`; `stale` retired; `lost` naming a document that is not there. */
const MOVED = {
  "docs/plan": { title: "Plan", address: "q3-plan" },
  "docs/plan/linkGrants/u1": { token: "t" },
  "addresses/old-plan": { docId: "plan", at: 1, by: "u-owner" },
  "addresses/q3-plan": { docId: "plan", at: 2, by: "u-owner" },
  "addresses/stale": { docId: "plan", at: 3, by: "u-owner", retired: 4 },
  "addresses/lost": { docId: "nowhere", at: 1, by: "u-owner" },
};

test("resolveDoc reaches a document by any address it has had, and says which was asked for", async () => {
  const { db, trips } = watched(MOVED);
  for (const name of ["q3-plan", "old-plan"]) {
    const found = await resolveDoc(db, name);
    assert.deepEqual([found.id, found.ref.path, found.alias, found.snap.data().title], ["plan", "docs/plan", name, "Plan"], name);
  }
  assert.equal(trips(), 4, "an address is the one read of both, then the document it names");
  const byId = await resolveDoc(db, "plan");
  assert.equal(byId.alias, undefined, "named by its id, there is no alias");
});

test("resolveDoc reads a document's id and the registry in one round trip, found or not", async () => {
  const { db, trips } = watched(MOVED);
  let getAlls = 0;
  const getAll = db.getAll;
  db.getAll = (...refs) => { getAlls += 1; assert.deepEqual(refs.map((r) => r.path), [`docs/${refs[0].id}`, `addresses/${refs[0].id}`]); return getAll(...refs); };
  await resolveDoc(db, "plan");
  assert.deepEqual([getAlls, trips()], [1, 1], "an id: one getAll, nothing more");
  await resolveDoc(db, "nothing-here");
  assert.deepEqual([getAlls, trips()], [2, 2], "an absent name costs the same");
});

test("an id is reached before an address of the same name", async () => {
  const { db } = watched({ ...MOVED, "docs/old-plan": { title: "Another" } });
  const found = await resolveDoc(db, "old-plan");
  assert.deepEqual([found.id, found.alias], ["old-plan", undefined]);
});

test("a retired address, or one naming a document that is gone, reaches nothing", async () => {
  const { db } = watched(MOVED);
  assert.equal(await resolveDoc(db, "stale"), null);
  assert.equal(await resolveDoc(db, "lost"), null);
  assert.equal(await resolveDocWith(db, "stale", (ref) => ref.collection("linkGrants").doc("u1")), null);
});

test("resolveDocById never reaches a document by an address", async () => {
  const { db } = watched(MOVED);
  assert.equal(await resolveDocById(db, "q3-plan"), null);
  assert.equal(await resolveDocById(db, "old-plan"), null);
  assert.equal((await resolveDocById(db, "plan")).id, "plan");
});

test("resolveDocWith reads the record beside the document an address names, not beside the address", async () => {
  const grant = (ref) => ref.collection("linkGrants").doc("u1");
  const { db, asked } = watched(MOVED);
  const found = await resolveDocWith(db, "old-plan", grant);
  assert.deepEqual([found.doc.id, found.doc.alias, found.beside.data().token], ["plan", "old-plan", "t"]);
  assert.ok(asked.includes("docs/plan"), "the grant read beside the document");
});

test("a link names the address the record says is current, never the id it was asked by", () => {
  const origin = "https://b.example";
  assert.equal(addressOf("plan", { address: "q3-plan" }), "q3-plan");
  assert.equal(addressOf("plan", {}), "plan");
  assert.equal(addressOf("plan", { address: "" }), "plan");
  assert.equal(addressOf("plan", undefined), "plan");
  assert.equal(docUrl(origin, { id: "plan", data: { address: "q3-plan" } }), `${origin}/d/q3-plan`);
  assert.equal(docUrl(origin, { id: "plan", data: {} }, { version: "v2", k: "a b" }), `${origin}/d/plan/v2?k=a%20b`);
  assert.equal(docUrl(origin, { id: "plan", address: "q3-plan" }, { version: "v2", threadId: "t1" }), `${origin}/d/q3-plan/v2#comment=t1`);
  assert.equal(docUrl(origin, { id: "plan", data: {} }, { threadId: "t1" }), `${origin}/d/plan`, "a thread is never linked without its version");
  const snap = { data: () => ({ address: "from-snapshot" }) };
  assert.equal(recordAddress({ id: "plan", ref: {}, snap }), "from-snapshot");
});

test("docRef and publicRef name a document's record and its public mirror", () => {
  const { db } = fakeFirestore({});
  assert.equal(docRef(db, "d1").path, "docs/d1");
  assert.equal(publicRef(db, "d1").path, "public/d1");
});

// --- What the compiler refuses ----------------------------------------------

const FUNCTIONS = join(__dirname, "..");
const ADDRESS = join(FUNCTIONS, "src", "lib", "address.ts");
const STORAGE = join(FUNCTIONS, "src", "lib", "storage.ts");
/** Where the check is compiled from, as if it sat in src/lib; it is never written there. */
const CHECK = join(FUNCTIONS, "src", "lib", "docid-brand.check.ts");

/**
 * Each call passes a string a request could have sent where a document's own
 * id is meant, and each must be a compile error: `@ts-expect-error` says so,
 * and is itself an error when the line compiles. The last lines are the same
 * calls made properly, which must compile.
 */
const CHECK_SOURCE = `
import type { Firestore } from "firebase-admin/firestore";
import { asDocId, docRef, publicRef, type ResolvedDoc } from "./address";
import { blobKey, versionFiles, versionObjectKey, type ListingBucket } from "./storage";
import { thumbObjectKey } from "./thumbs";
import { downloadKey } from "./zipstream";
import { readingsPrefix } from "./markdown/stored";
import { syncPresenceAccess } from "./presence";
import { syncPublicProjection } from "./publicdoc";
import { decodeCursor, saveCursor } from "./events";
import { readStaged, type StagingBucket } from "./staging";
import { readGate } from "../endpoints/content";

export async function check(db: Firestore, raw: string, bucket: ListingBucket & StagingBucket, found: ResolvedDoc) {
  // @ts-expect-error a request's string is not a document's id
  docRef(db, raw);
  // @ts-expect-error a request's string is not a document's id
  publicRef(db, raw);
  // @ts-expect-error a request's string is not a document's id
  blobKey(raw, "0".repeat(64));
  // @ts-expect-error a request's string is not a document's id
  await versionFiles(raw, "v1", {}, bucket);
  // @ts-expect-error a request's string is not a document's id
  versionObjectKey(raw, "v1", {}, "index.html");
  // @ts-expect-error a request's string is not a document's id
  thumbObjectKey(raw, "v1", "cover.jpg");
  // @ts-expect-error a request's string is not a document's id
  downloadKey(raw, "0".repeat(64));
  // @ts-expect-error a request's string is not a document's id
  readingsPrefix(raw, "v1");
  // @ts-expect-error a request's string is not a document's id
  await syncPresenceAccess(raw, []);
  // @ts-expect-error a request's string is not a document's id
  await syncPublicProjection(db, raw);
  // @ts-expect-error a request's string is not a document's id
  decodeCursor("cursor", raw);
  // @ts-expect-error a request's string is not a document's id
  await saveCursor(db, "uid", "token", raw, "cursor");
  // @ts-expect-error a request's string is not a document's id
  await readStaged({ bucket, uid: "uid", docId: raw, stagingIds: [] });
  // @ts-expect-error a request's string is not a found document
  await readGate(null, raw, null);

  const id = asDocId(raw);
  docRef(db, id);
  blobKey(found.id, "0".repeat(64));
  await syncPublicProjection(db, found.id);
  await readGate(null, found, null);
}
`;

const EXPECTED = (CHECK_SOURCE.match(/@ts-expect-error/g) ?? []).length;

/**
 * The check compiled with the project's own options, against `src` as it is,
 * except for any file `replace` serves in its place. Answers each diagnostic
 * as `<file>:<line> <code>`.
 */
function compile(replace = {}) {
  const config = ts.readConfigFile(join(FUNCTIONS, "tsconfig.json"), ts.sys.readFile).config;
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, FUNCTIONS);
  const served = { ...replace, [CHECK]: replace[CHECK] ?? CHECK_SOURCE };
  const host = ts.createCompilerHost({ ...options, noEmit: true });
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, language, ...rest) =>
    name in served ? ts.createSourceFile(name, served[name], language) : getSourceFile(name, language, ...rest);
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (name) => name in served || fileExists(name);
  const program = ts.createProgram({ rootNames: [CHECK], options: { ...options, noEmit: true }, host });
  return ts.getPreEmitDiagnostics(program).map((d) => {
    const file = d.file ? d.file.fileName.slice(FUNCTIONS.length + 1) : "?";
    const line = d.file ? d.file.getLineAndCharacterOfPosition(d.start ?? 0).line + 1 : 0;
    return { at: `${file}:${line}`, code: d.code, text: ts.flattenDiagnosticMessageText(d.messageText, " ") };
  });
}

test("every function that keys by a document's id refuses a string a request sent", () => {
  assert.ok(EXPECTED >= 10, "the check names too few functions to say anything");
  assert.deepEqual(compile(), [], "a raw string compiles where a document's id is meant, or a proper call does not");
});

test("the check fails when the brand is gone, or one signature takes a plain string", () => {
  // The controls the test above needs, run every time: a check that cannot
  // fail is not a check. Without the brand, every refusal compiles.
  const unbranded = readFileSync(ADDRESS, "utf8").replace(
    'export type DocId = string & { readonly __brand: "DocId" };',
    "export type DocId = string;",
  );
  assert.notEqual(unbranded, readFileSync(ADDRESS, "utf8"), "the brand's declaration moved; update this control");
  const unused = compile({ [ADDRESS]: unbranded }).filter((d) => d.code === 2578);
  // All but readGate's: a string is not a found document, brand or none.
  assert.equal(unused.length, EXPECTED - 1);

  // One signature loosened: only its line stops being a refusal.
  const loose = readFileSync(STORAGE, "utf8").replace("export function blobKey(docId: DocId,", "export function blobKey(docId: string,");
  assert.notEqual(loose, readFileSync(STORAGE, "utf8"), "blobKey's signature moved; update this control");
  const one = compile({ [STORAGE]: loose });
  assert.equal(one.length, 1);
  assert.equal(one[0].code, 2578);
  // Reported at the directive, the line above the call; the source opens with a blank line.
  const directive = CHECK_SOURCE.split("\n").findIndex((l) => l.includes("blobKey(raw"));
  assert.equal(one[0].at, `src/lib/docid-brand.check.ts:${directive}`);

  // And the refusals are the compiler's, not the directive's: without it, each line is an error.
  const bare = compile({ [CHECK]: CHECK_SOURCE.replace(/^\s*\/\/ @ts-expect-error.*\n/gm, "") });
  assert.equal(bare.length, EXPECTED);
  assert.ok(bare.every((d) => d.code === 2345 || d.code === 2322), bare.map((d) => `${d.at} ${d.text}`).join("\n"));
});
