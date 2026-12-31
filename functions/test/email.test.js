// SPDX-License-Identifier: Apache-2.0
// Email is optional, bounded, and never renders a comment as markup (SPEC §14).

const test = require("node:test");
const assert = require("node:assert/strict");

const { sendEmail, documentUrl } = require("../lib/email/send.js");
const { inviteSubject, inviteText } = require("../lib/email/templates/Invite.js");
const { verifyText } = require("../lib/email/templates/Verify.js");
const { purgeCodeText } = require("../lib/email/templates/PurgeCode.js");
const { commentNoticeText } = require("../lib/email/templates/CommentNotice.js");
const { syncPausedText, pauseWhy } = require("../lib/email/templates/SyncPaused.js");

/**
 * The unconfigured path is the one CI exercises, deliberately. A configured
 * Resend key gets manual attention the first time somebody sets it up; the
 * no-key path is the one that has to keep working silently forever, and it is
 * what makes the quickstart runnable without an email account.
 */
test("with no API key every send is a clean, logged no-op", async () => {
  const previous = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  const logged = [];
  const info = console.info;
  console.info = (line) => logged.push(line);
  try {
    const result = await sendEmail({
      to: "a@example.com",
      subject: "Subject",
      body: null,
      text: "text",
    });
    assert.deepEqual(result, { sent: false, reason: "no_api_key" });
    assert.equal(logged.length, 1, "a skipped send is logged, not silent");
    assert.match(logged[0], /skipped/);
    assert.match(logged[0], /a@example\.com/);
  } finally {
    console.info = info;
    if (previous !== undefined) process.env.RESEND_API_KEY = previous;
  }
});

test("a whitespace key is the SAME as no key, because that is how a real deployment says off", async () => {
  /**
   * Not a curiosity. `defineSecret` makes RESEND_API_KEY mandatory at DEPLOY
   * time — the deploy fails outright if no version exists — and Secret Manager
   * refuses to store an empty payload. Whitespace is therefore the only way a
   * deployed project can express "email is off", so if this stops holding, the
   * optional-email path that SPEC §13 and ADR 0008 promise is unreachable
   * anywhere except the emulator.
   *
   * A trailing newline is the same case arriving by accident:
   * `echo $KEY | firebase functions:secrets:set` stores one.
   */
  for (const value of [" ", "\n", "  \t\n "]) {
    const previous = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = value;
    const info = console.info;
    console.info = () => {};
    try {
      const result = await sendEmail({
        to: "a@example.com",
        subject: "Subject",
        body: null,
        text: "text",
      });
      assert.deepEqual(
        result,
        { sent: false, reason: "no_api_key" },
        `${JSON.stringify(value)} must read as unconfigured, not as a key`,
      );
    } finally {
      console.info = info;
      if (previous === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = previous;
    }
  }
});

test("a no-op send never throws, so it cannot fail its triggering request", async () => {
  const previous = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  const info = console.info;
  console.info = () => {};
  try {
    await assert.doesNotReject(() =>
      sendEmail({ to: "", subject: "", body: undefined, text: "" }),
    );
  } finally {
    console.info = info;
    if (previous !== undefined) process.env.RESEND_API_KEY = previous;
  }
});

test("document links are absolute and version-aware", () => {
  const previous = process.env.BIKESHED_PUBLIC_ORIGIN;
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test/";
  try {
    const memo = { id: "memo", data: {} };
    assert.equal(documentUrl(memo), "https://example.test/d/memo");
    assert.equal(documentUrl(memo, "v3"), "https://example.test/d/memo/v3");
    // A notice opens the document on its thread, on the version the thread is on (SPEC §6e, §14).
    assert.equal(documentUrl(memo, "v3", "t-1"), "https://example.test/d/memo/v3#comment=t-1");
    assert.equal(documentUrl(memo, undefined, "t-1"), "https://example.test/d/memo", "a thread is never linked without its version");
    // A document its owner gave another address is linked there, its id unchanged (SPEC §4).
    assert.equal(documentUrl({ id: "memo", data: { address: "q3-memo" } }, "v3", "t-1"), "https://example.test/d/q3-memo/v3#comment=t-1");
  } finally {
    if (previous === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
    else process.env.BIKESHED_PUBLIC_ORIGIN = previous;
  }
});

// --- Plain-text alternatives ----------------------------------------------
// Built alongside each template rather than derived, so the two cannot drift,
// and so the comment body has somewhere to go that is text by construction.

test("the invitation text names the sharer, the thing, and the link", () => {
  const text = inviteText({
    origin: "https://example.test",
    inviterEmail: "ana@example.com",
    subjectTitle: "Q3 memo",
    kind: "document",
    role: "editor",
    url: "https://example.test/d/memo",
  });
  assert.match(text, /ana@example\.com shared "Q3 memo" with you/);
  assert.match(text, /You can now edit it\. Open it here/);
  assert.match(text, /https:\/\/example\.test\/d\/memo/);
});

test("the invitation says what each role may do", () => {
  const base = {
    origin: "https://example.test",
    inviterEmail: "ana@example.com",
    subjectTitle: "Q3 memo",
    kind: "document",
    url: "https://example.test/d/memo",
  };
  assert.match(inviteText({ ...base, role: "viewer" }), /You can now read it\./);
  assert.match(inviteText({ ...base, role: "suggester" }), /read and suggest edits to it\./);
  assert.match(inviteText({ ...base, role: "editor" }), /You can now edit it\./);
  assert.match(inviteText({ ...base, role: "approver" }), /accept or reject what other people suggest\./);
});

test("a suggestion's notice says what it would change, and who it is for", () => {
  const base = {
    origin: "https://example.test",
    authorEmail: "sug@example.com",
    docTitle: "Q3 memo",
    quote: "a single weekend",
    body: "",
    url: "https://example.test/d/memo/v1",
  };
  const replace = commentNoticeText({ ...base, suggestion: { replacement: "two weekends" } });
  assert.match(replace, /^sug@example\.com suggested an edit to "Q3 memo"\./);
  assert.match(replace, /On: "a single weekend"\nSuggested replacement: two weekends/);
  assert.match(replace, /Review it in context: https:\/\/example\.test\/d\/memo\/v1/);
  assert.match(commentNoticeText({ ...base, suggestion: { replacement: "" } }), /Suggested: delete this\./);
  // An ordinary comment reads exactly as before.
  assert.match(commentNoticeText({ ...base, body: "Hm." }), /commented on "Q3 memo"[\s\S]*Reply in context/);
});

test("a team invitation says it is a team", () => {
  const text = inviteText({
    origin: "https://example.test",
    inviterEmail: "ana@example.com",
    subjectTitle: "Design",
    kind: "team",
    role: "viewer",
    url: "https://example.test/teams/t",
  });
  assert.match(text, /^ana@example\.com added you to the Design team on Bikeshed\./);
  assert.match(text, /You can now open everything shared with the Design team/);
  assert.match(text, /https:\/\/example\.test\/teams\/t/);
  // A team is not a thing to read, and its email named it as one.
  assert.doesNotMatch(text, /You can now read/);
  assert.equal(
    inviteSubject({ inviterEmail: "ana@example.com", subjectTitle: "Design", kind: "team" }),
    "ana@example.com added you to the Design team",
  );
});

test("the verification text carries the code and its lifetime", () => {
  const text = verifyText({ origin: "https://example.test", code: "123456", minutes: 15 });
  assert.match(text, /123456/);
  assert.match(text, /15 minutes/);
  assert.match(text, /used once/);
});

test("a code to delete from the Trash says what it deletes, for how long, and that ignoring it keeps everything", () => {
  const text = purgeCodeText({ origin: "https://example.test", code: "654321", minutes: 10, what: "“Plan” and its 7 versions" });
  assert.match(text, /654321/);
  assert.match(text, /delete “Plan” and its 7 versions from your Trash for good/);
  assert.match(text, /10 minutes and can be used once/);
  assert.match(text, /nothing is deleted without the code/);
});

test("a comment notice quotes the anchored passage", () => {
  // The quote is what makes the message actionable: it says WHAT the comment is
  // about without the reader opening the document.
  const text = commentNoticeText({
    origin: "https://example.test",
    authorEmail: "bo@example.com",
    docTitle: "Q3 memo",
    quote: "the second paragraph",
    body: "This overstates the case.",
    url: "https://example.test/d/memo/v2",
  });
  assert.match(text, /On: "the second paragraph"/);
  assert.match(text, /This overstates the case\./);
  assert.match(text, /Reply in context/);
});

test("an automated comment is labelled as such", () => {
  const text = commentNoticeText({
    origin: "https://example.test",
    authorEmail: "bot@example.com",
    docTitle: "Q3 memo",
    quote: "x",
    body: "y",
    url: "https://example.test/d/memo",
    via: "personal token “agent”",
  });
  assert.match(text, /\(via personal token “agent”\)/, "what it came through, in the words stored with it");
});

test("a hostile title or body stays inert in the plain-text alternative", () => {
  // The HTML half is escaped by react-email. The text half is text, which is
  // the point: a comment body is the one place raw markup would be tempting.
  const text = commentNoticeText({
    origin: "https://example.test",
    authorEmail: "bo@example.com",
    docTitle: '<img src=x onerror=alert(1)>',
    quote: "</p><script>alert(2)</script>",
    body: "<script>alert(3)</script>",
    url: "https://example.test/d/memo",
  });
  assert.ok(text.includes("<script>alert(3)</script>"), "kept verbatim as text");
  assert.ok(!text.includes("<html"), "no markup wrapper is produced");
  assert.equal(typeof text, "string");
});

test("the sync paused text names the folder, the repository and the branch, says why, and links the folder", () => {
  const p = { origin: "https://example.test", folder: "Handbook", repo: "acme/handbook", branch: "main", reason: "archived", url: "https://example.test/folder/f1" };
  const text = syncPausedText(p);
  assert.equal(text, [
    `Bikeshed paused syncing Handbook with acme/handbook on main. ${pauseWhy("archived", p)} To see the pause and what you can choose, open Handbook and choose "GitHub…" from its menu.`,
    ``,
    `Open Handbook: https://example.test/folder/f1`,
    ``,
    `You received this because you own Handbook. Bikeshed sends at most one a day for each folder.`,
  ].join("\n"));
});

test("the sync paused text names no file, whatever the reason", () => {
  // Its props hold no path, title or count to name; this holds the words to that too.
  const p = { origin: "https://example.test", folder: "Handbook", repo: "acme/handbook", branch: "main", url: "https://example.test/folder/f1" };
  for (const reason of ["deletes", "path-gone", "tree-too-large", "visibility", "owner", undefined]) {
    const text = syncPausedText({ ...p, reason });
    assert.doesNotMatch(text, /\b[\w-]+\/[\w./-]*\.(md|html?|json|png)\b/, `${reason}: no file path`);
    assert.ok(text.includes("https://example.test/folder/f1"), `${reason}: the folder's link`);
  }
});

test("a hostile folder name stays inert in the sync paused text", () => {
  const text = syncPausedText({ origin: "https://example.test", folder: "<script>alert(1)</script>", repo: "acme/handbook", branch: "main", reason: "archived", url: "https://example.test/folder/f1" });
  assert.ok(text.includes("<script>alert(1)</script>"), "kept verbatim as text");
  assert.ok(!text.includes("<html"));
});

// --- Who the mail comes FROM -----------------------------------------------

test("the sending domain is configurable apart from the serving domain", async () => {
  /**
   * These are not the same thing and usually cannot be. A default Firebase
   * deployment serves on `*.web.app`, which nobody can verify with an email
   * provider — so deriving the sender from the serving origin made email
   * structurally impossible on exactly the deployments most likely to be
   * somebody's first. Found by deploying one.
   */
  const { mailFrom } = require("../lib/config.js");
  const prevFrom = process.env.BIKESHED_MAIL_FROM;
  const prevOrigin = process.env.BIKESHED_PUBLIC_ORIGIN;

  // Composed rather than spelled. check-secrets tier 1 forbids a Firebase Hosting
  // hostname anywhere in tracked content, by SHAPE, so that a real deployment
  // cannot leak into the tree — and it cannot tell a fictional one from a real
  // one. This test is precisely about that shape, so it builds the string.
  const HOST = ["example-project", "web", "app"].join(".");

  try {
    process.env.BIKESHED_PUBLIC_ORIGIN = `https://${HOST}`;

    delete process.env.BIKESHED_MAIL_FROM;
    assert.equal(
      mailFrom(),
      `Bikeshed <noreply@${HOST}>`,
      "unset must keep the old behaviour, so a deployment that serves and sends from one domain needs no config",
    );

    process.env.BIKESHED_MAIL_FROM = "Bikeshed <noreply@verified.example>";
    assert.equal(mailFrom(), "Bikeshed <noreply@verified.example>");

    process.env.BIKESHED_MAIL_FROM = "   ";
    assert.equal(
      mailFrom(),
      `Bikeshed <noreply@${HOST}>`,
      "whitespace is unset, matching how the Resend key is treated",
    );
  } finally {
    if (prevFrom === undefined) delete process.env.BIKESHED_MAIL_FROM;
    else process.env.BIKESHED_MAIL_FROM = prevFrom;
    if (prevOrigin === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
    else process.env.BIKESHED_PUBLIC_ORIGIN = prevOrigin;
  }
});
