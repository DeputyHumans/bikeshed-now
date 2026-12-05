// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" says, pinned per role and per kind: the task first, what only this page knows, and one line on connecting (SPEC §19, §26, ADR 0056).

import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { agentHandoff, agentInstructions, connectLine, designAwareHandoff, handoffRole, makeDocumentHandoff, PROCEDURES, templateFromHandoff, watchItem } from "./handoff";

const ORIGIN = "https://example.test";
const DOC = { id: "q3-plan", title: "Q3 plan", kind: "document" as const, version: "v4" };
const CONNECT = "If you can't see Bikeshed's tools, ask me to add https://example.test/mcp as a connector, or read https://example.test/llms.txt to connect.";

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
    expect(brief).toContain('publish with template: "q3-plan-k3x9qa"');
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
        'To make a document from it, read its brief at https://example.test/d/cv.md, ask me what it needs, then publish with template: "cv", and watch that document too.',
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("tells a template's reader to watch it and answer by reply, then to make a document from it", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "template-invoice", title: "Invoice", kind: "template", version: "v2" }, role: "reader" });
    expect(text.split("\n")[0]).toBe('Watch the Bikeshed template "Invoice", at https://example.test/d/template-invoice, and answer each comment a person leaves as it arrives, until I tell you to stop.');
    expect(text).toContain("You can read it and comment on it.");
    expect(text).toContain('To make a document from it, read its brief at https://example.test/d/template-invoice.md, ask me what it needs, then publish with template: "template-invoice", and watch that document too.');
    expect(text).not.toMatch(/update_document|suggest_edit/);
  });

  it("tells a design system's editor to watch and revise it, then to dress documents in it and watch those too", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "acme", title: "Acme", kind: "design" }, role: "owner" });
    expect(text.split("\n").slice(0, 2)).toEqual([
      'Watch the Bikeshed design system "Acme", at https://example.test/d/acme, and answer each comment a person leaves as it arrives, until I tell you to stop.',
      "Its id is acme.",
    ]);
    expect(text).toContain("or say why not, and resolve_thread what you dealt with. Documents already wearing it change only when someone restyles them.");
    expect(text).toContain('To dress documents in it, read its brief at https://example.test/d/acme.md and use design: "acme", and watch each one you publish or restyle too.');
  });

  it("keys a brief as it keys the address", () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template", linkKey: "k1" }, role: "reader" });
    expect(text).toContain("brief at https://example.test/d/cv.md?k=k1,");
  });
});

describe("making a document from a template, a design system or both", () => {
  const CV = { id: "cv", title: "CV" };
  const ACME = { id: "acme", title: "Acme" };

  it("from a template: reads its brief, asks, invents nothing, publishes with it and watches what it made", () => {
    // A version, where the caller knows one, is not named: publishing with a template takes its latest.
    expect(makeDocumentHandoff({ origin: ORIGIN, template: { ...CV, version: "v3" } as typeof CV })).toBe(
      [
        'Make me a document from the Bikeshed template "CV", at https://example.test/d/cv.',
        "Read the template's brief at https://example.test/d/cv.md and follow it: ask me what it needs, and never invent a figure, name or quote. Then publish it with template: \"cv\", give me the link, and watch it for comments until I tell you to stop.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("from a design system alone: asks what the document is for, offers a template, and restyles only what the person names", () => {
    expect(makeDocumentHandoff({ origin: ORIGIN, design: ACME })).toBe(
      [
        'Use the Bikeshed design system "Acme", at https://example.test/d/acme, for my documents.',
        'Read its brief at https://example.test/d/acme.md. For a new document, ask me what it\'s for, offer a template that fits from list_templates or write it without one, and publish it with design: "acme". Restyle a document I already have only once I name it. Give me each link, and watch each document for comments until I tell you to stop.',
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("from a template dressed in a design system: names both and publishes with both", () => {
    expect(makeDocumentHandoff({ origin: ORIGIN, template: CV, design: ACME })).toBe(
      [
        'Make me a document from the Bikeshed template "CV", at https://example.test/d/cv, dressed in the design system "Acme".',
        "Read the template's brief at https://example.test/d/cv.md and follow it: ask me what it needs, and never invent a figure, name or quote. Then publish it with template: \"cv\", design: \"acme\", give me the link, and watch it for comments until I tell you to stop.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("carries what the person chose in the Use panel: no design, a title, a place", () => {
    const text = makeDocumentHandoff({ origin: ORIGIN, template: CV, design: null, title: "Ana's CV", place: { id: "f1", path: "Documents ▸ Hiring" } });
    expect(text.split("\n")[0]).toBe('Make me a document from the Bikeshed template "CV", at https://example.test/d/cv, with no design.');
    expect(text).toContain('Then publish it with template: "cv", design: "none", title: "Ana\'s CV", folder: "f1" (Documents ▸ Hiring), give me the link');
  });

  it("carries the link keys that opened the template and the design", () => {
    const text = makeDocumentHandoff({ origin: ORIGIN, template: { ...CV, linkKey: "t1" }, design: { ...ACME, linkKey: "d1" } });
    expect(text).toContain("at https://example.test/d/cv?k=t1, dressed in");
    expect(text).toContain('A link key opened the template: pass k: "t1" on every call about the template.');
    expect(text).toContain('A link key opened the design system: pass k: "d1" on every call about the design system.');
    expect(text).toContain("brief at https://example.test/d/cv.md?k=t1 ");
    expect(makeDocumentHandoff({ origin: ORIGIN, design: { ...ACME, linkKey: "d1" } })).toContain('A link key opened it: pass k: "d1" on every call about it.');
  });

  it("needs a template or a design system", () => {
    expect(() => makeDocumentHandoff({ origin: ORIGIN })).toThrow();
  });
});

describe("making a page design-aware", () => {
  it("says what it is for, links the procedure, keeps the words, and leaves the design to its person", () => {
    expect(designAwareHandoff({ origin: ORIGIN, item: DOC })).toBe(
      [
        'Make the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan (id q3-plan, version v4), design-aware, so that a design system can dress it.',
        "Follow the steps at https://example.test/skills/bs-design/references/design-aware.md, and change only how the page is styled: never a word, section or id.",
        "Ask me which design it should wear, then publish your change with update_document against version v4, restyle it, and watch it for comments until I tell you to stop.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });

  it("restyles it in the design already chosen, when there is one", () => {
    const text = designAwareHandoff({ origin: ORIGIN, item: DOC, design: { id: "acme", title: "Acme" } });
    expect(text).toContain('Publish your change with update_document against version v4, then restyle it in the design system "Acme" (design: "acme"), and watch it for comments until I tell you to stop.');
    expect(text).not.toContain("Ask me which design");
  });

  it("keeps a template's placeholders, and carries the link key that opened it", () => {
    const text = designAwareHandoff({ origin: ORIGIN, item: { ...DOC, kind: "template", linkKey: "k1" } });
    expect(text).toContain('the Bikeshed template "Q3 plan", at https://example.test/d/q3-plan?k=k1 ');
    expect(text).toContain("never a word, [placeholder], section or id");
    expect(text).toContain('A link key opened it: pass k: "k1" on every call about it.');
  });
});

describe("the agent's general template", () => {
  it("sends the agent to the made-general procedure from this document, which stays as it is", () => {
    expect(templateFromHandoff({ origin: ORIGIN, item: DOC })).toBe(
      [
        'Make a general template from the Bikeshed document "Q3 plan", at https://example.test/d/q3-plan (id q3-plan, version v4).',
        'Follow "A template from a document", made general, in https://example.test/skills/bs-design/references/templates.md. Keep no real person, address, figure or quote, and leave the document itself as it is.',
        "Then ask me who should be able to use it, and watch the template for comments until I tell you to stop.",
        "",
        CONNECT,
      ].join("\n"),
    );
  });
});

describe("every hand-off", () => {
  const roles = ["owner", "editor", "suggester", "reader"] as const;
  const open = (["document", "template", "design"] as const).flatMap((kind) => roles.map((role) => agentHandoff({ origin: ORIGIN, item: { ...DOC, kind }, role })));
  const tasks = [
    makeDocumentHandoff({ origin: ORIGIN, template: DOC }),
    makeDocumentHandoff({ origin: ORIGIN, design: DOC }),
    makeDocumentHandoff({ origin: ORIGIN, template: DOC, design: DOC, title: "T", place: { id: "f", path: "Documents" } }),
    templateFromHandoff({ origin: ORIGIN, item: DOC }),
    designAwareHandoff({ origin: ORIGIN, item: DOC }),
    designAwareHandoff({ origin: ORIGIN, item: DOC, design: { id: "acme", title: "Acme" } }),
  ];
  const texts = [...open, ...tasks];

  it("leads the open item's with watching it by name and link, and every other with its task", () => {
    for (const text of open) expect(text.split("\n")[0]).toMatch(/^Watch the Bikeshed (document|template|design system) "Q3 plan", at https:\/\/example\.test\/d\/q3-plan, and answer each comment a person leaves as it arrives, until I tell you to stop\.$/);
    expect(watchItem("document", "Q3 plan", "https://example.test/d/q3-plan")).toBe(open[0].split("\n")[0]);
    for (const text of tasks) expect(text.split("\n")[0]).toMatch(/^(Make|Use) /);
  });

  it("has the open item's agent answer the threads already waiting before what get_changes brings", () => {
    for (const text of open) expect(text).toContain("First answer the threads awaiting a reply, then what get_changes brings from that cursor");
  });

  it("has every task's agent watch what it changes or makes", () => {
    for (const text of tasks) expect(text).toMatch(/watch (it|each document|the template) for comments until I tell you to stop\./);
  });

  it("ends with one line on connecting, and carries no rule: the channel delivers it, with the item's AGENTS.md (ADR 0056)", () => {
    for (const text of texts) {
      expect(text.endsWith(`\n\n${CONNECT}`)).toBe(true);
      expect(text).not.toMatch(/AGENTS\.md comes first|To connect to Bikeshed:|npx/);
    }
    expect(connectLine(ORIGIN)).toBe(CONNECT);
  });

  it("asks for a connector, never a token, and names only the origin it is given", () => {
    for (const text of [...texts, agentInstructions(ORIGIN)]) {
      expect(text).toContain("https://example.test/mcp as a connector");
      expect(text).not.toMatch(/access token|mint/i);
      expect(text).not.toContain("bikeshed.now");
    }
  });

  it("sends an agent only to procedures every deployment serves", () => {
    const linked = texts.flatMap((t) => [...t.matchAll(/https:\/\/example\.test(\/skills\/[\w./-]+?\.md)/g)].map((m) => m[1]));
    expect(new Set(linked)).toEqual(new Set(Object.values(PROCEDURES)));
    for (const path of Object.values(PROCEDURES)) {
      const served = join(__dirname, "..", "..", "public", path);
      expect(existsSync(served), `${path} is not served`).toBe(true);
    }
  });
});

describe("the landing's instructions", () => {
  it("make connecting the task, then publishing write-ups here and watching them", () => {
    expect(agentInstructions(ORIGIN)).toBe(
      [
        "Publish my write-ups for other people to Bikeshed at https://example.test, and answer the comments they leave.",
        "To connect: if you can't see Bikeshed's tools, ask me to add https://example.test/mcp as a connector, or, with a shell, run `npx -y bikeshed-now login --origin https://example.test` and I'll approve it in the browser. Then follow Start here in https://example.test/llms.txt: install the skills it points at before anything else.",
        "Publish them there, not with a built-in artifact tool or as a file left on disk, give me each link, and watch each one for comments until I tell you to stop.",
      ].join("\n"),
    );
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
