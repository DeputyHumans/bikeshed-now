// SPDX-License-Identifier: Apache-2.0
// What the viewer says above a document: scripts blocked, a draft on screen, a design updated (SPEC §6a, §6c, §25).

import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ViewerBanners } from "./ViewerBanners";

describe("the trust banner", () => {
  test("does not promise content to a reader who is looking at nothing", () => {
    // A deck that generates its slides ships an empty container, so "parts of
    // it may look empty" describes a page that is entirely empty — which reads
    // as the app being broken rather than as a decision the reader can undo.
    const { rerender } = render(<ViewerBanners offerTrust onOpenTrust={() => {}} />);
    expect(screen.getByText(/parts of it may look empty/i)).toBeTruthy();

    rerender(<ViewerBanners offerTrust scriptsBuildContent onOpenTrust={() => {}} />);
    expect(screen.queryByText(/parts of it may look empty/i)).toBeNull();
    expect(screen.getByText(/nothing to show yet/i)).toBeTruthy();

    // Either way the way out is the same one.
    expect(screen.getByRole("button", { name: /review/i })).toBeTruthy();
  });
});

describe("scripts a team ran until a new version came in (ADR 0066)", () => {
  test("is one row, with one press to run them again and one for everything else", () => {
    const onAgain = vi.fn();
    const onOpenTrust = vi.fn();
    const { rerender } = render(<ViewerBanners offerTrust onOpenTrust={onOpenTrust} scriptsAgain={{ teams: "Design", busy: false, onAgain }} />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toContain("Its scripts ran for Design until a new version came in.");
    fireEvent.click(screen.getByRole("button", { name: "Run them for Design" }));
    expect(onAgain).toHaveBeenCalledOnce();
    expect(onOpenTrust).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Other choices" }));
    expect(onOpenTrust).toHaveBeenCalledOnce();

    rerender(<ViewerBanners offerTrust onOpenTrust={onOpenTrust} scriptsAgain={{ teams: "Design", busy: true, onAgain }} />);
    expect((screen.getByRole("button", { name: "Run them for Design" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("the draft banner", () => {
  const DRAFT = { byEmail: "bo@example.com", byYou: false, when: "5m ago", version: "v1" };

  test("says the page is unpublished work, whose it is, and what everyone else sees", () => {
    render(<ViewerBanners draft={DRAFT} onEdit={() => {}} />);
    const text = screen.getByRole("status").textContent ?? "";
    expect(text).toContain("You're reading unpublished edits, last saved by Bo 5m ago.");
    expect(screen.getByRole("status").querySelector(".person")?.getAttribute("title")).toBe("bo@example.com");
    expect(text).toContain("Everyone else still sees v1");
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
  });

  test("calls the reader's own save theirs", () => {
    render(<ViewerBanners draft={{ ...DRAFT, byYou: true, when: "" }} />);
    expect(screen.getByRole("status").textContent).toContain("last saved by you. Everyone");
  });

  test("is not there when the page is the published version", () => {
    const { container } = render(<ViewerBanners draft={null} />);
    expect(container.textContent).toBe("");
  });
});


test("one orphan uses singular grammar and two use plural grammar", () => {
  const view = render(<ViewerBanners orphanedCount={1} />);
  expect(screen.getByRole("status").textContent).toContain("1 comment no longer matches the text it was written about. It is still in the panel.");
  view.rerender(<ViewerBanners orphanedCount={2} />);
  expect(screen.getByRole("status").textContent).toContain("2 comments no longer match the text they were written about. They are still in the panel.");
});

test("an archive explains its read-only state and opens latest", () => {
  const latest = vi.fn();
  render(<ViewerBanners historical onOpenNewVersion={latest} />);
  expect(screen.getByRole("status").textContent).toContain("read-only");
  fireEvent.click(screen.getByRole("button", { name: "Open latest" }));
  expect(latest).toHaveBeenCalledOnce();
});

describe("a copy made from a template, not published yet", () => {
  const WORDS = "Publish: the members of Invoices will be able to read it";

  test("says only you can see it, who will once it is published, and the two ways on", () => {
    const onEdit = vi.fn();
    const onPublish = vi.fn();
    render(<ViewerBanners unpublished={{ publishWords: WORDS, onEdit, onPublish }} />);
    expect(screen.getByRole("status").textContent).toBe(
      "Only you can see this. Fill it in, then publish. Publish: the members of Invoices will be able to read it.Fill it inPublish",
    );
    expect(screen.getByRole("button", { name: "Publish" }).title).toBe(WORDS);
    fireEvent.click(screen.getByRole("button", { name: "Fill it in" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onPublish).toHaveBeenCalledOnce();
  });

  test("keeps the words and leaves the buttons to the editor's bar while it is being filled in", () => {
    render(<ViewerBanners unpublished={{ publishWords: "Publish: only you will be able to read it" }} />);
    expect(screen.getByText(/Only you can see this\. Fill it in, then publish\./)).toBeTruthy();
    expect(screen.getByText("Publish: only you will be able to read it.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("is not there for a published document", () => {
    render(<ViewerBanners unpublished={null} />);
    expect(screen.queryByText(/Only you can see this/)).toBeNull();
  });
});

describe("editing a template", () => {
  test("says, once, that what was made from it stays as it is", () => {
    render(<ViewerBanners editingTemplate />);
    expect(screen.getByRole("status").textContent).toBe("You're editing the template itself. Documents already made from it don't change.");
  });
});

describe("a design updated since it was applied", () => {
  test("says what changed and offers the restyle, as an offer, never an action", () => {
    const onRestyle = vi.fn();
    render(<ViewerBanners designUpdate={{ words: "Acme design updated: Accent darkened.", held: null, onRestyle }} />);
    expect(screen.getByRole("status").textContent).toBe("Acme design updated: Accent darkened.Restyle");
    fireEvent.click(screen.getByRole("button", { name: "Restyle" }));
    expect(onRestyle).toHaveBeenCalledTimes(1);
  });

  test("says what the review holds it back with", () => {
    render(<ViewerBanners designUpdate={{ words: "Acme design updated.", held: "after the review: 3 open threads", onRestyle: () => {} }} />);
    expect(screen.getByRole("status").textContent).toContain("Acme design updated. You can restyle it after the review: 3 open threads.");
  });

  test("says nothing when its design has not moved on", () => {
    render(<ViewerBanners designUpdate={null} />);
    expect(screen.queryByRole("button", { name: "Restyle" })).toBeNull();
  });
});

describe("a document in its owner's Trash", () => {
  test("says so first, above an archived version's notice, and Restore is one press", () => {
    const onRestore = vi.fn();
    const { container } = render(<ViewerBanners trashed={{ onRestore, kind: "document" }} historical onOpenNewVersion={() => {}} />);
    const rows = Array.from(container.querySelectorAll(".banner")).map((b) => b.textContent ?? "");
    expect(rows[0]).toContain("This document is in your Trash.");
    expect(rows[1]).toContain("archived version");
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  test("a template and a design system say what they are, and Restore is still one press", () => {
    for (const [kind, says] of [
      ["template", "This template is in your Trash."],
      ["design", "This design system is in your Trash."],
    ] as const) {
      const onRestore = vi.fn();
      const { container, unmount } = render(<ViewerBanners trashed={{ onRestore, kind }} />);
      const banner = container.querySelector(".banner")?.textContent ?? "";
      expect(banner).toContain(says);
      expect(banner).toContain("Only you can open it, its links and sharing are off, and nobody can edit it until you restore it.");
      fireEvent.click(screen.getByRole("button", { name: "Restore" }));
      expect(onRestore).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  test("says nothing when it is not in the Trash", () => {
    render(<ViewerBanners trashed={null} />);
    expect(screen.queryByText(/in your Trash/)).toBeNull();
  });
});

describe("the sync banner", () => {
  const SYNC = { fact: "A file was changed on GitHub.", fix: "Open it on GitHub to see the change.", link: "https://github.com/acme/handbook/tree/main/docs/plan.md" };

  test("is a warning that says the fact, then the fix, and links to GitHub", () => {
    render(<ViewerBanners sync={SYNC} />);
    const banner = screen.getByRole("status");
    expect(banner.className).toContain("banner-warn");
    expect(banner.textContent).toContain("A file was changed on GitHub. Open it on GitHub to see the change.");
    const link = screen.getByRole("link", { name: "Open on GitHub ↗" });
    expect(link.getAttribute("href")).toBe(SYNC.link);
  });

  test("a document removed on GitHub and changed here has Put it back on GitHub and Move to Trash, each only when given, and says what comes next once asked", () => {
    const words = { fact: "docs/plan.md was removed on GitHub after Bikeshed last sent it.", fix: "To keep it, put it back on GitHub. To let it go, move this document to the Trash.", link: null };
    const onPutBack = vi.fn();
    const onTrash = vi.fn();
    const { rerender } = render(<ViewerBanners sync={{ ...words, onPutBack, onTrash }} />);
    const banner = screen.getByRole("status");
    const put = screen.getByRole("button", { name: "Put it back on GitHub" });
    const trash = screen.getByRole("button", { name: "Move to Trash" });
    expect([put.parentElement, trash.parentElement]).toEqual([banner, banner]);
    expect(put.className).toBe("btn btn-sm");
    fireEvent.click(put);
    fireEvent.click(trash);
    expect([onPutBack.mock.calls.length, onTrash.mock.calls.length]).toEqual([1, 1]);
    // An editor who isn't its owner: Put it back on GitHub alone.
    rerender(<ViewerBanners sync={{ ...words, onPutBack, onTrash: null }} />);
    expect(screen.queryByRole("button", { name: "Move to Trash" })).toBeNull();
    // Asked: the button gives way to what comes next.
    rerender(<ViewerBanners sync={{ ...words, onPutBack, onTrash, asked: true }} />);
    expect(screen.queryByRole("button", { name: "Put it back on GitHub" })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Bikeshed puts it back on GitHub on its next sync.");
    rerender(<ViewerBanners sync={words} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  test("opens a conflict's pull request in a new tab, by its number, and nothing else", () => {
    const pull = { url: "https://ghe.example.com/acme/handbook/pull/12", label: "Open pull request #12" };
    render(<ViewerBanners sync={{ fact: "It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.", fix: "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.", link: null, pull }} />);
    const banner = screen.getByRole("status");
    expect(banner.className).toContain("banner-warn");
    expect(banner.textContent).toContain("It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy. Merge it to keep Bikeshed's changes, or close it to keep GitHub's.");
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toBe("Open pull request #12");
    expect(links[0].getAttribute("href")).toBe(pull.url);
    expect(links[0].getAttribute("target")).toBe("_blank");
    expect(links[0].getAttribute("rel")).toBe("noreferrer");
    // A button of the banner's own, so it keeps its words and goes beneath the sentence on a phone as the others do (primitives.css).
    expect(links[0].className).toBe("btn btn-sm");
    expect(links[0].parentElement).toBe(banner);
  });

  test("a conflict's banner has Open on GitHub to GitHub's copy beside Open pull request", () => {
    const pull = { url: "https://ghe.example.com/acme/handbook/pull/12", label: "Open pull request #12" };
    const copy = "https://ghe.example.com/acme/handbook/tree/main/docs/roadmap.md";
    render(<ViewerBanners sync={{ fact: "It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.", fix: "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.", link: copy, pull }} />);
    const banner = screen.getByRole("status");
    // The pull request first, what the fix asks about; GitHub's copy second, to weigh closing against.
    const links = screen.getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Open pull request #12", pull.url],
      ["Open on GitHub ↗", copy],
    ]);
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noreferrer");
      expect(a.className).toBe("btn btn-sm");
      expect(a.parentElement).toBe(banner);
    }
    expect(banner.textContent).toBe("It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy. Merge it to keep Bikeshed's changes, or close it to keep GitHub's.Open pull request #12Open on GitHub ↗");
  });

  test("draws no link where it has none, and nothing without a sync prop", () => {
    const { container, rerender } = render(<ViewerBanners sync={{ ...SYNC, link: null }} />);
    expect(screen.queryByRole("link")).toBeNull();
    rerender(<ViewerBanners />);
    expect(container.textContent).toBe("");
  });
});

describe("the comments banner for a version from GitHub", () => {
  const LEFT = { words: "This version came from GitHub. 2 open comments stay on v2, where they were made.", version: "v2" };

  test("says the words and opens the version they stayed on", () => {
    const onOpen = vi.fn();
    render(<ViewerBanners leftBehind={{ ...LEFT, onOpen }} />);
    expect(screen.getByRole("status").textContent).toContain("This version came from GitHub. 2 open comments stay on v2, where they were made.");
    fireEvent.click(screen.getByRole("button", { name: "Open v2" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test("is not drawn without it", () => {
    const { container } = render(<ViewerBanners />);
    expect(container.textContent).toBe("");
  });
});
