// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" says, pinned per kind: the task, the item's link, what was chosen here, and one line on connecting (SPEC §19, §26, ADR 0065).

import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { agentHandoff, agentInstructions, connectLine, designAwareHandoff, makeDocumentHandoff, OWN_WORDS, PROCEDURES, templateFromHandoff } from "./handoff";

const ORIGIN = "https://example.test";
const DOC = { id: "q3-plan", title: "Q3 plan", kind: "document" as const };
const CONNECT = "If you don't have Bikeshed's tools, read https://example.test/llms.txt to connect.";
const ADDED = "If I add instructions below in this message, follow them first.";
const lines = (...text: string[]) => [...text, "", CONNECT, ADDED].join("\n");

describe("the open item's hand-off", () => {
  it("has a document's comments answered, those already there first and new ones watched for, in the document where the answer belongs there", () => {
    expect(agentHandoff({ origin: ORIGIN, item: DOC })).toBe(
      lines(
        'Answer the comments on the Bikeshed document "Q3 plan", and keep watching for new ones: https://example.test/d/q3-plan',
        "If an answer changes what the document should say, update the document too, not only the thread.",
      ),
    );
  });

  it("adds an open template's second task, making a document from it, when the person asks", () => {
    expect(agentHandoff({ origin: ORIGIN, item: { id: "cv", title: "CV", kind: "template" } })).toBe(
      lines(
        'Answer the comments on the Bikeshed template "CV", and keep watching for new ones: https://example.test/d/cv',
        "If an answer changes what the template should say, update the template too, not only the thread.",
        "When I ask, make me a document from it.",
      ),
    );
  });

  it("adds an open design system's second task, dressing a document in it, when the person asks", () => {
    expect(agentHandoff({ origin: ORIGIN, item: { id: "acme", title: "Acme", kind: "design" } })).toBe(
      lines(
        'Answer the comments on the Bikeshed design system "Acme", and keep watching for new ones: https://example.test/d/acme',
        "If an answer changes what the design system should say, update the design system too, not only the thread.",
        "When I ask, dress a document in it.",
      ),
    );
  });

  it("links the address its owner gave it, which every tool takes for its id, with the key that opened it", () => {
    const moved = { ...DOC, id: "q3-plan-k3x9qa", address: "acme-q3", linkKey: "a b/c" };
    for (const text of [agentHandoff({ origin: ORIGIN, item: moved }), designAwareHandoff({ origin: ORIGIN, item: moved }), templateFromHandoff({ origin: ORIGIN, item: moved })]) {
      expect(text.split("\n")[0]).toMatch(/: https:\/\/example\.test\/d\/acme-q3\?k=a%20b%2Fc$/);
      expect(text).not.toContain("q3-plan-k3x9qa");
    }
  });
});

describe("making a document from a template, a design system or both", () => {
  const CV = { id: "cv", title: "CV" };
  const ACME = { id: "acme", title: "Acme" };

  it("from a template: the task and its link", () => {
    expect(makeDocumentHandoff({ origin: ORIGIN, template: CV })).toBe(lines('Make me a document from the Bikeshed template "CV": https://example.test/d/cv'));
  });

  it("from a design system alone: the agent asks which document, so it restyles none its person did not name", () => {
    expect(makeDocumentHandoff({ origin: ORIGIN, design: ACME })).toBe(
      lines('Ask me which document to make or restyle in the Bikeshed design system "Acme": https://example.test/d/acme'),
    );
  });

  it("carries every choice made in the Use panel, one to a line", () => {
    expect(makeDocumentHandoff({ origin: ORIGIN, template: CV, design: ACME, title: "Ana's CV", place: { id: "f1", path: "Documents ▸ Hiring" } })).toBe(
      lines(
        'Make me a document from the Bikeshed template "CV": https://example.test/d/cv',
        'Design system: "Acme", https://example.test/d/acme',
        'Title: "Ana\'s CV"',
        "Folder: Documents ▸ Hiring (id f1)",
      ),
    );
  });

  it("says a design chosen as none, and nothing about one not chosen", () => {
    expect(makeDocumentHandoff({ origin: ORIGIN, template: CV, design: null })).toContain("\nDesign system: none\n");
    expect(makeDocumentHandoff({ origin: ORIGIN, template: CV })).not.toContain("Design system");
  });

  it("keys the link of whichever a key opened", () => {
    const text = makeDocumentHandoff({ origin: ORIGIN, template: { ...CV, linkKey: "t1" }, design: { ...ACME, address: "acme-brand", linkKey: "d1" } });
    expect(text).toContain("https://example.test/d/cv?k=t1\n");
    expect(text).toContain('Design system: "Acme", https://example.test/d/acme-brand?k=d1\n');
    expect(makeDocumentHandoff({ origin: ORIGIN, design: { ...ACME, linkKey: "d1" } })).toContain("https://example.test/d/acme?k=d1\n");
  });

  it("needs a template or a design system", () => {
    expect(() => makeDocumentHandoff({ origin: ORIGIN })).toThrow();
  });
});

describe("making a page design-aware", () => {
  it("says what it is for and links the procedure, which asks for the design", () => {
    expect(designAwareHandoff({ origin: ORIGIN, item: DOC })).toBe(
      lines(
        'Make the Bikeshed document "Q3 plan" design-aware, so that a design system can dress it: https://example.test/d/q3-plan',
        "Follow https://example.test/skills/bs-design/references/design-aware.md",
      ),
    );
  });

  it("restyles it in the design already chosen, when there is one", () => {
    expect(designAwareHandoff({ origin: ORIGIN, item: { ...DOC, kind: "template" }, design: { id: "acme", title: "Acme" } })).toBe(
      lines(
        'Make the Bikeshed template "Q3 plan" design-aware, so that a design system can dress it: https://example.test/d/q3-plan',
        "Follow https://example.test/skills/bs-design/references/design-aware.md",
        'Then restyle it in the design system "Acme": https://example.test/d/acme',
      ),
    );
  });
});

describe("the agent's general template", () => {
  it("names which of the file's procedures to follow", () => {
    expect(templateFromHandoff({ origin: ORIGIN, item: DOC })).toBe(
      lines(
        'Make a general template from the Bikeshed document "Q3 plan": https://example.test/d/q3-plan',
        'Follow "A template from a document", made general, in https://example.test/skills/bs-design/references/templates.md',
      ),
    );
  });
});

describe("every hand-off", () => {
  const texts = [
    ...(["document", "template", "design"] as const).map((kind) => agentHandoff({ origin: ORIGIN, item: { ...DOC, kind } })),
    makeDocumentHandoff({ origin: ORIGIN, template: DOC }),
    makeDocumentHandoff({ origin: ORIGIN, design: DOC }),
    makeDocumentHandoff({ origin: ORIGIN, template: DOC, design: DOC, title: "T", place: { id: "f", path: "Documents" } }),
    templateFromHandoff({ origin: ORIGIN, item: DOC }),
    designAwareHandoff({ origin: ORIGIN, item: DOC }),
    designAwareHandoff({ origin: ORIGIN, item: DOC, design: { id: "acme", title: "Acme" } }),
  ];

  it("ends with one line on connecting, which names the guide and leaves the rest to it, then one for what the person adds under it", () => {
    for (const text of texts) expect(text.endsWith(`\n\n${CONNECT}\n${ADDED}`)).toBe(true);
    expect(connectLine(ORIGIN)).toBe(CONNECT);
    expect(OWN_WORDS).toBe(ADDED);
  });

  it("points only at this message, because a document and its comments reach the agent below it too, and ends with no line break, which some terminals send on", () => {
    for (const text of texts) {
      expect(text.split("\n").at(-1)).toContain("in this message");
      expect(text).toBe(text.trimEnd());
    }
  });

  it("repeats nothing the agent's channel says: no tool, argument, version, role, rule or AGENTS.md (ADR 0065)", () => {
    for (const text of [...texts, agentInstructions(ORIGIN)]) {
      expect(text).not.toMatch(/\b[a-z]+_[a-z_]+\b|AGENTS\.md|\bversion\b|\bcursor\b|pass k|You can (edit|read|suggest)|\/mcp|npx/);
    }
  });

  it("asks for no token, and names only the origin it is given", () => {
    for (const text of [...texts, agentInstructions(ORIGIN)]) {
      expect(text).not.toMatch(/token|mint/i);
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
  it("are the standing order, the guide that says how, and a question about what to make", () => {
    expect(agentInstructions(ORIGIN)).toBe(
      "Publish my write-ups for other people to Bikeshed, and answer the comments they leave. Start with https://example.test/llms.txt: it says how to connect and what to do.\n" +
        "Then ask me what I'd like to make, such as a report, a slide deck or a landing page, and start it from the template and design system that fit best.",
    );
  });
});
