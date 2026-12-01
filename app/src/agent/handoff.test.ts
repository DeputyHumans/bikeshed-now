// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" says, pinned per role and per kind, and the rule it ends with, word for word (SPEC §19, §26).

import { describe, expect, it } from "vitest";

import { agentHandoff, designAwareHandoff, handoffRole, templateFromHandoff } from "./handoff";
import { AGENTS_RULE } from "./rule";

const ORIGIN = "https://example.test";
const DOC = { id: "q3-plan", title: "Q3 plan", kind: "document" as const, version: "v4" };

const CONNECT = [
  "To connect to Bikeshed:",
  "Read https://example.test/llms.txt first: it is the complete guide, and its Start here installs the skills.",
  "If you can't see Bikeshed's tools, ask me to add https://example.test/mcp as a connector.",
  "If you have a shell, run `npx -y bikeshed-now login --origin https://example.test` and I'll approve it in the browser.",
  "",
  AGENTS_RULE,
].join("\n");

describe("the hand-off for a document", () => {
  it("tells an owner's agent to revise and answer threads, under its AGENTS.md", () => {
    expect(agentHandoff({ origin: ORIGIN, item: DOC, role: "owner" })).toBe(
      [
        'This is a Bikeshed document, "Q3 plan", at https://example.test/d/q3-plan',
        "Its id is q3-plan, version v4.",
        "",
        "You can edit it. Read it with get_document, which gives you its AGENTS.md first, and follow its AGENTS.md.",
        "Revise it with update_document against version v4, and answer its comment threads with get_comments and reply_to_comment.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("tells an editor's agent the same as an owner's", () => {
    expect(agentHandoff({ origin: ORIGIN, item: DOC, role: "editor" })).toBe(agentHandoff({ origin: ORIGIN, item: DOC, role: "owner" }));
  });

  it("tells a suggester's agent to propose with suggest_edit, never to edit", () => {
    const text = agentHandoff({ origin: ORIGIN, item: DOC, role: "suggester" });
    expect(text).toBe(
      [
        'This is a Bikeshed document, "Q3 plan", at https://example.test/d/q3-plan',
        "Its id is q3-plan, version v4.",
        "",
        "You can suggest changes to it, not make them. Read it with get_document, and follow its AGENTS.md.",
        "Propose each change with suggest_edit, for a person to accept or reject, and answer its threads with reply_to_comment.",
        "",
        CONNECT,
      ].join("\n"),
    );
    expect(text).not.toContain("update_document");
  });

  it("tells a reader's agent to read and comment, and nothing more", () => {
    const text = agentHandoff({ origin: ORIGIN, item: DOC, role: "reader" });
    expect(text).toBe(
      [
        'This is a Bikeshed document, "Q3 plan", at https://example.test/d/q3-plan',
        "Its id is q3-plan, version v4.",
        "",
        "You can read it and comment on it. Read it with get_document, and follow its AGENTS.md.",
        "Raise each point with add_comment, on the passage it is about.",
        "",
        CONNECT,
      ].join("\n"),
    );
    expect(text).not.toMatch(/update_document|suggest_edit/);
  });

  it("links to the address its owner gave it, and names its id as its id", () => {
    const moved = { ...DOC, id: "q3-plan-k3x9qa", address: "acme-q3", linkKey: "k1" };
    const text = agentHandoff({ origin: ORIGIN, item: moved, role: "owner" });
    expect(text.split("\n").slice(0, 2)).toEqual([
      'This is a Bikeshed document, "Q3 plan", at https://example.test/d/acme-q3?k=k1',
      'Its id is q3-plan-k3x9qa, version v4. A link key opened it: pass k: "k1" on every call.',
    ]);
    const brief = agentHandoff({ origin: ORIGIN, item: { ...moved, kind: "template" }, role: "reader" });
    expect(brief).toContain("Read its brief at https://example.test/d/acme-q3.md?k=k1, ask me what it needs");
    expect(brief).toContain('(template: "q3-plan-k3x9qa")');
    expect(designAwareHandoff({ origin: ORIGIN, item: moved })).toContain("at https://example.test/d/acme-q3?k=k1 (id q3-plan-k3x9qa, version v4)");
    expect(templateFromHandoff({ origin: ORIGIN, item: moved })).toContain("at https://example.test/d/acme-q3?k=k1 (id q3-plan-k3x9qa, version v4)");
  });

  it("carries the link key that opened it, in the address and as k", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { ...DOC, linkKey: "a b/c" }, role: "reader" });
    expect(text).toContain("at https://example.test/d/q3-plan?k=a%20b%2Fc\n");
    expect(text).toContain('A link key opened it: pass k: "a b/c" on every call.');
  });
});

describe("the hand-off for a template or a design system", () => {
  it("points a template's agent at its brief, to ask and then publish with it", () => {
    expect(agentHandoff({ origin: ORIGIN, item: { id: "template-invoice", title: "Invoice", kind: "template", version: "v2" }, role: "reader" })).toBe(
      [
        'This is a Bikeshed template, "Invoice", at https://example.test/d/template-invoice',
        "Its id is template-invoice, version v2.",
        "",
        'Read its brief at https://example.test/d/template-invoice.md, ask me what it needs, then publish with its template (template: "template-invoice").',
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("lets a template's editor change the template itself, and says what that leaves alone", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template", version: "v3" }, role: "editor" });
    expect(text).toContain("Read its brief at https://example.test/d/cv.md, ask me what it needs");
    expect(text).toContain("You may also change the template itself, with update_document against version v3. Documents already made from it don't change.");
  });

  it("points a design system's agent at its page, and at design: <id>", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "acme", title: "Acme", kind: "design" }, role: "reader" });
    expect(text).toBe(
      [
        'This is a Bikeshed design system, "Acme", at https://example.test/d/acme',
        "Its id is acme.",
        "",
        "Read it at https://example.test/d/acme.md; dress documents in it with design: acme.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("keys a brief as it keys the address", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template", linkKey: "k1" }, role: "reader" });
    expect(text).toContain("brief at https://example.test/d/cv.md?k=k1,");
  });
});

describe("making a page design-aware", () => {
  it("names the page and its version, keeps its words, and leaves the design to its person", () => {
    expect(designAwareHandoff({ origin: ORIGIN, item: DOC })).toBe(
      [
        'Make the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan (id q3-plan, version v4), design-aware, so that a design can dress it.',
        'Follow the bs-design skill\'s "Make the page design-aware": link _design/design.css and style the page only through the design\'s custom properties. Keep every word, section and id as it is.',
        "Publish it as a new version with update_document against version v4, then ask me which design it should wear.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("carries the link key that opened it", () => {
    const text = designAwareHandoff({ origin: ORIGIN, item: { ...DOC, kind: "template", linkKey: "k1" } });
    expect(text).toContain('the Bikeshed template "Q3 plan", at https://example.test/d/q3-plan?k=k1 ');
    expect(text).toContain('A link key opened it: pass k: "k1" on every call.');
  });
});

describe("every hand-off", () => {
  const texts = [
    ...(["owner", "editor", "suggester", "reader"] as const).map((role) => agentHandoff({ origin: ORIGIN, item: DOC, role })),
    agentHandoff({ origin: ORIGIN, item: { ...DOC, kind: "template" }, role: "reader" }),
    agentHandoff({ origin: ORIGIN, item: { ...DOC, kind: "design" }, role: "owner" }),
    templateFromHandoff({ origin: ORIGIN, item: DOC }),
    designAwareHandoff({ origin: ORIGIN, item: DOC }),
  ];

  it("ends with the AGENTS.md rule, word for word", () => {
    for (const text of texts) expect(text.endsWith(`\n\n${AGENTS_RULE}`)).toBe(true);
  });

  it("asks for a connector or a browser login, never a token, and names only the origin it is given", () => {
    for (const text of texts) {
      expect(text).toContain("https://example.test/mcp as a connector");
      expect(text).not.toMatch(/access token|mint/i);
      expect(text).not.toContain("bikeshed.now");
    }
  });
});

describe("the agent's general template", () => {
  it("asks for the bs-design skill's customised template from this document's address", () => {
    const text = templateFromHandoff({ origin: ORIGIN, item: DOC });
    expect(text.split("\n").slice(0, 2)).toEqual([
      'Make a general template from the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan (id q3-plan, version v4).',
      "Use the bs-design skill's template-from-a-document workflow, customised: replace every real person, figure, address and quote with realistic made-up content, make the page design-aware, write its AGENTS.md and description, then publish it as a template and ask me who should see it.",
    ]);
  });
});

describe("handoffRole", () => {
  const record = {
    ownerEmail: "ana@example.com",
    viewers: [],
    editors: ["ed@example.com"],
    suggesters: ["sue@example.com"],
    approvers: [],
    members: [],
  };
  it.each([
    ["ana@example.com", "owner"],
    ["ed@example.com", "editor"],
    ["sue@example.com", "suggester"],
    ["rae@example.com", "reader"],
    ["", "reader"],
  ])("%s is %s", (email, role) => {
    expect(handoffRole(record as never, email)).toBe(role);
  });
});
