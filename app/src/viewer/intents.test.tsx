// SPDX-License-Identifier: Apache-2.0
// Use this design system signed out: sign up, and come back to choosing a template, through its own intent (SPEC §25).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { safeNext } from "../next";
import { USE_DESIGN_INTENT, USE_INTENT } from "../templates";
import { signUpFor, useIntents } from "./intents";

describe("signUpFor", () => {
  it("sends a reader to sign up and back to the document with what they asked for, and the key that opened it", () => {
    expect(signUpFor("brand", USE_DESIGN_INTENT)).toBe(`/signup?next=${encodeURIComponent("/d/brand?use-design=1")}`);
    expect(signUpFor("brand", USE_DESIGN_INTENT, "tok")).toBe(`/signup?next=${encodeURIComponent("/d/brand?k=tok&use-design=1")}`);
    expect(signUpFor("cv", USE_INTENT)).toBe(`/signup?next=${encodeURIComponent("/d/cv?use=1")}`);
    // Its own parameter, never the template's.
    expect(USE_DESIGN_INTENT).not.toBe(USE_INTENT);
  });
});

/** The viewer's part of it, as DocViewer wires it: the button, and the intents done once the document is resolved. */
function Viewer({ signedIn, onUse }: { signedIn: boolean; onUse: () => void }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const at = useLocation();
  const [dialog, setDialog] = useState<string | null>(null);
  useIntents(params, setParams, signedIn, { [USE_INTENT]: onUse, [USE_DESIGN_INTENT]: () => setDialog("use-design") });
  return (
    <>
      <output data-testid="at">{at.pathname + at.search}</output>
      <output data-testid="dialog">{dialog ?? ""}</output>
      <button type="button" onClick={() => (signedIn ? setDialog("use-design") : navigate(signUpFor("brand", USE_DESIGN_INTENT, "tok")))}>
        Use this design system
      </button>
    </>
  );
}

/** Sign-up, as far as this needs it: done, it goes where `next` says, if that is safe. */
function SignUp({ onDone }: { onDone: () => void }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        onDone();
        navigate(safeNext(params.get("next")));
      }}
    >
      Sign up
    </button>
  );
}

function App({ onUse }: { onUse: () => void }) {
  const [signedIn, setSignedIn] = useState(false);
  return (
    <Routes>
      <Route path="/d/:docId" element={<Viewer signedIn={signedIn} onUse={onUse} />} />
      <Route path="/signup" element={<SignUp onDone={() => setSignedIn(true)} />} />
    </Routes>
  );
}

describe("Use this design system, signed out", () => {
  it("signs up and comes back to step one, once, with the intent taken out of the address, and the template's Use left alone", async () => {
    const onUse = vi.fn();
    render(
      <MemoryRouter initialEntries={["/d/brand?k=tok"]}>
        <App onUse={onUse} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("dialog").textContent).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Use this design system" }));
    // On the sign-up page, with the way back in its address.
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
    await act(async () => {});
    expect(screen.getByTestId("dialog").textContent).toBe("use-design");
    // The key kept, the intent gone, so a reload opens nothing twice.
    expect(screen.getByTestId("at").textContent).toBe("/d/brand?k=tok");
    expect(onUse).not.toHaveBeenCalled();
  });

  it("waits until the document is resolved as the account before it opens anything", async () => {
    const onUse = vi.fn();
    function Waiting() {
      const [params, setParams] = useSearchParams();
      const [ready, setReady] = useState(false);
      const [opened, setOpened] = useState(0);
      useIntents(params, setParams, ready, { [USE_INTENT]: onUse, [USE_DESIGN_INTENT]: () => setOpened((n) => n + 1) });
      return (
        <>
          <output data-testid="opened">{opened}</output>
          <button type="button" onClick={() => setReady(true)}>
            Resolved
          </button>
        </>
      );
    }
    render(
      <MemoryRouter initialEntries={["/d/brand?use-design=1"]}>
        <Routes>
          <Route path="/d/:docId" element={<Waiting />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("opened").textContent).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: "Resolved" }));
    await act(async () => {});
    expect(screen.getByTestId("opened").textContent).toBe("1");
    expect(onUse).not.toHaveBeenCalled();
  });
});
