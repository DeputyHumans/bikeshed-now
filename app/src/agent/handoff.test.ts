// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" says, pinned per role and per kind: watching first, and the rule it ends with, word for word (SPEC §19, §26).

import { describe, expect, it } from "vitest";

import { WATCH_EVERY, agentHandoff, designAwareHandoff, handoffRole, makeFromTemplateHandoff, templateFromHandoff, watchItem, wearDesignHandoff } from "./handoff";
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
  it("tells an owner's agent to watch it first, answer what is waiting, then revise and resolve, under its AGENTS.md", () => {
    expect(agentHandoff({ origin: ORIGIN, item: DOC, role: "owner" })).toBe(
      [
        'Watch the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan, and answer each comment a person leaves as it arrives, until I tell you to stop.',
        "Its id is q3-plan, version v4.",
        "",
        "You can edit it. Read it with get_document, which gives you a cursor, and follow its AGENTS.md.",
        "First answer the threads awaiting a reply, then what get_changes brings from that cursor: reply_to_comment, revise with update_document against version v4 or say why not, and resolve_thread what you dealt with.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("tells an editor's agent the same as an owner's", () => {
    expect(agentHandoff({ origin: ORIGIN, item: DOC, role: "editor" })).toBe(agentHandoff({ origin: ORIGIN, item: DOC, role: "owner" }));
  });

  it("tells a suggester's agent to watch it and answer by reply and suggest_edit, never to edit", () => {
    const text = agentHandoff({ origin: ORIGIN, item: DOC, role: "suggester" });
    expect(text).toBe(
      [
        'Watch the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan, and answer each comment a person leaves as it arrives, until I tell you to stop.',
        "Its id is q3-plan, version v4.",
        "",
        "You can suggest changes to it, not make them. Read it with get_document, which gives you a cursor, and follow its AGENTS.md.",
        "First answer the threads awaiting a reply, then what get_changes brings from that cursor: reply_to_comment, and propose each change with suggest_edit, for a person to accept or reject.",
        "",
        CONNECT,
      ].join("\n"),
    );
    expect(text).not.toContain("update_document");
  });

  it("tells a reader's agent to watch every comment and answer by reply, and to raise its own points, never to edit or suggest", () => {
    const text = agentHandoff({ origin: ORIGIN, item: DOC, role: "reader" });
    expect(text).toBe(
      [
        'Watch the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan, and answer each comment a person leaves as it arrives, until I tell you to stop.',
        "Its id is q3-plan, version v4.",
        "",
        "You can read it and comment on it. Read it with get_document, which gives you a cursor, and follow its AGENTS.md.",
        "First answer the threads awaiting a reply, then what get_changes brings from that cursor, with reply_to_comment, and raise your own points with add_comment, on the passage each is about.",
        "",
        CONNECT,
      ].join("\n"),
    );
    expect(text).not.toMatch(/update_document|suggest_edit|resolve_thread/);
  });

  it("links to the address its owner gave it, and names its id as its id", () => {
    const moved = { ...DOC, id: "q3-plan-k3x9qa", address: "acme-q3", linkKey: "k1" };
    const text = agentHandoff({ origin: ORIGIN, item: moved, role: "owner" });
    expect(text.split("\n").slice(0, 2)).toEqual([
      'Watch the Bikeshed document "Q3 plan", at https://example.test/d/acme-q3?k=k1, and answer each comment a person leaves as it arrives, until I tell you to stop.',
      'Its id is q3-plan-k3x9qa, version v4. A link key opened it: pass k: "k1" on every call.',
    ]);
    const brief = agentHandoff({ origin: ORIGIN, item: { ...moved, kind: "template" }, role: "reader" });
    expect(brief).toContain("read its brief at https://example.test/d/acme-q3.md?k=k1, ask me what it needs");
    expect(brief).toContain('(template: "q3-plan-k3x9qa")');
    expect(designAwareHandoff({ origin: ORIGIN, item: moved })).toContain("at https://example.test/d/acme-q3?k=k1 (id q3-plan-k3x9qa, version v4)");
    expect(templateFromHandoff({ origin: ORIGIN, item: moved })).toContain("at https://example.test/d/acme-q3?k=k1 (id q3-plan-k3x9qa, version v4)");
  });

  it("carries the link key that opened it, in the address and as k", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { ...DOC, linkKey: "a b/c" }, role: "reader" });
    expect(text).toContain("at https://example.test/d/q3-plan?k=a%20b%2Fc, and answer");
    expect(text).toContain('A link key opened it: pass k: "a b/c" on every call.');
  });
});

describe("the hand-off for an open template or design system", () => {
  it("tells a template's editor to watch and revise it, then to make a document from it and watch that too", () => {
    expect(agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template", version: "v3" }, role: "editor" })).toBe(
      [
        'Watch the Bikeshed template "CV", at https://example.test/d/cv, and answer each comment a person leaves as it arrives, until I tell you to stop.',
        "Its id is cv, version v3.",
        "",
        "You can edit it. Read it with get_document, which gives you a cursor, and follow its AGENTS.md.",
        "First answer the threads awaiting a reply, then what get_changes brings from that cursor: reply_to_comment, revise with update_document against version v3 or say why not, and resolve_thread what you dealt with. Documents already made from it don't change.",
        'To make a document from it, read its brief at https://example.test/d/cv.md, ask me what it needs, then publish with its template (template: "cv"), and watch that document too.',
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("tells a template's reader to watch it and answer by reply, then to make a document from it", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "template-invoice", title: "Invoice", kind: "template", version: "v2" }, role: "reader" });
    expect(text.split("\n").slice(0, 1)).toEqual([
      'Watch the Bikeshed template "Invoice", at https://example.test/d/template-invoice, and answer each comment a person leaves as it arrives, until I tell you to stop.',
    ]);
    expect(text).toContain("You can read it and comment on it.");
    expect(text).toContain('To make a document from it, read its brief at https://example.test/d/template-invoice.md, ask me what it needs, then publish with its template (template: "template-invoice"), and watch that document too.');
    expect(text).not.toMatch(/update_document|suggest_edit/);
  });

  it("tells a design system's editor to watch and revise it, then to dress documents in it and watch those too", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "acme", title: "Acme", kind: "design" }, role: "owner" });
    expect(text.split("\n").slice(0, 2)).toEqual([
      'Watch the Bikeshed design system "Acme", at https://example.test/d/acme, and answer each comment a person leaves as it arrives, until I tell you to stop.',
      "Its id is acme.",
    ]);
    expect(text).toContain("or say why not, and resolve_thread what you dealt with. Documents already wearing it change only when someone restyles them.");
    expect(text).toContain("To dress documents in it, read it at https://example.test/d/acme.md and use design: acme, and watch each one you publish or restyle too.");
  });

  it("keys a brief as it keys the address", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template", linkKey: "k1" }, role: "reader" });
    expect(text).toContain("brief at https://example.test/d/cv.md?k=k1,");
  });
});

describe("the Use panel's and a template card's hand-off", () => {
  it("leads with watching what it publishes, then makes a document from the template, and nothing about changing it", () => {
    expect(agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template", version: "v3" }, role: "owner", use: true })).toBe(
      [
        WATCH_EVERY,
        'This is a Bikeshed template, "CV", at https://example.test/d/cv',
        "Its id is cv, version v3.",
        "",
        'Read its brief at https://example.test/d/cv.md, ask me what it needs, then publish with its template (template: "cv").',
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("dresses documents in a design system, watching what it publishes", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "acme", title: "Acme", kind: "design" }, role: "reader", use: true });
    expect(text.split("\n").slice(0, 2)).toEqual([WATCH_EVERY, 'This is a Bikeshed design system, "Acme", at https://example.test/d/acme']);
    expect(text).toContain("Read it at https://example.test/d/acme.md; dress documents in it with design: acme.");
    expect(text).not.toMatch(/Watch the Bikeshed|update_document|reply_to_comment/);
  });

  it("is the open item's on a document, which nothing is made from", () => {
    expect(agentHandoff({ origin: ORIGIN, item: DOC, role: "owner", use: true })).toBe(agentHandoff({ origin: ORIGIN, item: DOC, role: "owner" }));
  });
});

describe("making a page design-aware", () => {
  it("names the page and its version, keeps its words, and leaves the design to its person", () => {
    expect(designAwareHandoff({ origin: ORIGIN, item: DOC })).toBe(
      [
        WATCH_EVERY,
        'Make the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan (id q3-plan, version v4), design-aware.',
        'Follow the bs-design skill\'s "Make the page design-aware": link _design/design.css, style the page only through the design\'s custom properties, and keep every word, section and id.',
        "Publish it with update_document against version v4, then ask me which design it should wear.",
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
  const roles = ["owner", "editor", "suggester", "reader"] as const;
  const open = (["document", "template", "design"] as const).flatMap((kind) => roles.map((role) => agentHandoff({ origin: ORIGIN, item: { ...DOC, kind }, role })));
  const others = [
    agentHandoff({ origin: ORIGIN, item: { ...DOC, kind: "template" }, role: "owner", use: true }),
    agentHandoff({ origin: ORIGIN, item: { ...DOC, kind: "design" }, role: "reader", use: true }),
    templateFromHandoff({ origin: ORIGIN, item: DOC }),
    designAwareHandoff({ origin: ORIGIN, item: DOC }),
    makeFromTemplateHandoff({ origin: ORIGIN, item: DOC }),
    wearDesignHandoff({ origin: ORIGIN, item: DOC }),
  ];
  const texts = [...open, ...others];

  it("opens with watching for comments: the open item by name and link, every other with what it publishes or updates", () => {
    for (const text of open) expect(text.split("\n")[0]).toMatch(/^Watch the Bikeshed (document|template|design system) "Q3 plan", at https:\/\/example\.test\/d\/q3-plan, and answer each comment a person leaves as it arrives, until I tell you to stop\.$/);
    for (const text of others) expect(text.split("\n")[0]).toBe(WATCH_EVERY);
    expect(watchItem("document", "Q3 plan", "https://example.test/d/q3-plan")).toBe(open[0].split("\n")[0]);
  });

  it("has the open item's agent answer the threads already waiting before what get_changes brings", () => {
    for (const text of open) expect(text).toContain("First answer the threads awaiting a reply, then what get_changes brings from that cursor");
  });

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
    expect(text.split("\n").slice(0, 3)).toEqual([
      WATCH_EVERY,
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
