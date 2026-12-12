// SPDX-License-Identifier: Apache-2.0
// The app shell and routing (SPEC §7).

import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";

import { useAuth } from "./auth";
import { AddressNotice, signingInLabel } from "./components/AddressNotice";
import { useRouteAnalytics } from "./routeAnalytics";
import { CookieConsent } from "./components/CookieConsent";
import { Privacy, Terms } from "./pages/Legal";
import { Header } from "./components/Header";
import { Loading } from "./components/Spinner";
import { DocList } from "./pages/DocList";
import { Trash } from "./pages/Trash";
import { Landing } from "./pages/Landing";
import { PublicFolder, Templates } from "./pages/Templates";
import { ViewerRoute } from "./viewer/ViewerRoute";
import { forgetNames } from "./people";
import { syncSignInName } from "./profiles";
import { SignUp } from "./pages/SignUp";
import { Account } from "./pages/Account";
import { Connect } from "./pages/Connect";
import { captureAuthorizeRequest } from "./oauth";
import { forgetGitHubAvailability, gitHubReturnOf, stripGitHubReturnFromAddress, withoutGitHubReturn, type GitHubReturn } from "./github";

/**
 * Publish the header's MEASURED height as `--header-h`, so every full-height
 * surface subtracts the real value rather than a magic constant — and stays
 * correct as the header condenses on a narrow viewport. A hardcoded 56px is
 * wrong the moment anything inside the header wraps.
 */
function useHeaderHeightVar() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".app-header");
    if (!header) return;
    const root = document.documentElement;
    const apply = () =>
      root.style.setProperty(
        "--header-h",
        `${Math.round(header.getBoundingClientRect().height)}px`,
      );
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(apply);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
}

/**
 * Your short name, kept in step with the one your sign-in provider gives on
 * every load, and everyone else's forgotten when the account changes: what one
 * account could read is not what the next can (people.ts, ADR 0040). Whether
 * GitHub sync is on for it goes too (github.ts).
 */
function useSignInName() {
  const { user, gate, emailLower } = useAuth();
  const uid = gate === "ready" && user ? user.uid : null;
  const providerName = user?.displayName ?? null;
  useEffect(() => {
    forgetNames();
    forgetGitHubAvailability();
    if (!uid) return;
    void syncSignInName(uid, emailLower, providerName).catch(() => {});
  }, [uid, emailLower, providerName]);
}

/**
 * The viewer is reachable without an account, because a public or unlinked
 * document is readable without one. Everything else is not.
 *
 * The gate is checked INSIDE the route rather than by wrapping it, so an
 * anonymous reader who follows a link to a public document lands on the
 * document rather than on a sign-in screen they cannot get past.
 *
 * `signedOut` is what a route shows somebody who has no account YET, and only
 * `/` passes one. The distinction is load-bearing: `AuthGate` has six states,
 * and `needs_email`, `needs_verification` and `not_allowed` are all
 * signed-in-but-not-admitted — the middle of a flow. Handing a landing page to
 * somebody waiting on a verification code would lose them the code field, and
 * `not_allowed` has a deployment-authored message they need to read. So the
 * fallback is reached from `signed_out` alone, and every other not-ready gate
 * still goes to SignUp.
 */
function RequireAccount({
  children,
  signedOut,
}: {
  children: React.ReactNode;
  signedOut?: React.ReactNode;
}) {
  const { gate, movingTo } = useAuth();
  if (gate === "loading") return <Loading label={signingInLabel(movingTo)} />;
  if (gate === "signed_out" && signedOut) return <>{signedOut}</>;
  if (gate !== "ready") return <SignUp />;
  return <>{children}</>;
}

/**
 * `/connect`, where an app asks to be connected (SPEC §23).
 *
 * The query is captured and stripped DURING RENDER, in a state initialiser,
 * and outside the sign-in gate. Both are load-bearing. `useRouteAnalytics`
 * runs as an effect of App, and a page inside `RequireAccount` is not mounted
 * while the gate is still loading, so an effect in the page would strip the URL
 * after analytics had already seen `client_id`, `redirect_uri` and `state` in
 * `document.location`. And because this route stays mounted while the gate
 * goes to signed out and back, the request survives a sign-in and "Switch
 * account" without being read from the URL again.
 */
export function ConnectRoute() {
  const [request] = useState(captureAuthorizeRequest);
  return (
    <RequireAccount>
      <Connect request={request} />
    </RequireAccount>
  );
}

/**
 * `/folder/:folderId`, where GitHub's way back lands with the flow's state
 * and a code GitHub issued to this person, in the address's fragment, which
 * no server is sent (SPEC §27).
 *
 * As `ConnectRoute` does, the two are read and stripped in a state
 * initialiser, outside the sign-in gate: a way back that lands signed out, or
 * while the gate is still loading, shows PublicFolder or SignUp, and the code
 * must not wait in the address or in Back until the workspace mounts. The
 * address bar loses both during render. The router still holds the address it
 * started with, so a replacing navigation brings it in line once it listens,
 * and nothing it writes later puts the code back. The workspace takes the
 * start once it mounts, and only once, and opens it only where sync is on.
 */
export function FolderRoute() {
  const { folderId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [githubReturn, setGithubReturn] = useState<{ folderId: string; start: GitHubReturn } | null>(() => {
    const start = gitHubReturnOf(location.hash);
    stripGitHubReturnFromAddress();
    return start && folderId ? { folderId, start } : null;
  });
  // An effect, not a layout effect: the router listens from a layout effect of
  // its own, which runs after this component's, and would miss the change.
  useEffect(() => {
    const hash = withoutGitHubReturn(location.hash);
    if (hash === null) return;
    navigate({ pathname: location.pathname, search: location.search, hash }, { replace: true, state: location.state });
  }, [location, navigate]);
  const taken = useCallback(() => setGithubReturn(null), []);
  return (
    // Signed out, a platform folder is Built in's public page and any other
    // folder's link opens what it reaches (SPEC §17, §26); signed in, the
    // workspace decides, and hands a folder its owner never shared with this
    // account to the shared-folder page.
    <RequireAccount signedOut={<PublicFolder />}>
      <DocList githubReturn={githubReturn} onGithubReturnTaken={taken} />
    </RequireAccount>
  );
}

export function App() {
  useHeaderHeightVar();
  useRouteAnalytics();
  useSignInName();

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Header />
      <main className="main" id="main" tabIndex={-1}>
        <AddressNotice />
        <Routes>
          {/* Signed in, the front door is Recent: what you read and what
              changed. Each space's root has its own address: Documents keeps
              the one Everything had (SPEC §13, §26). */}
          <Route
            path="/"
            element={
              <RequireAccount signedOut={<Landing />}>
                <DocList view="recent" />
              </RequireAccount>
            }
          />
          <Route
            path="/everything"
            element={
              <RequireAccount>
                <DocList view="everything" />
              </RequireAccount>
            }
          />
          <Route
            path="/templates"
            element={
              // Signed out, Built in: a public page that reads nothing but
              // GET /template (SPEC §26). Design systems likewise.
              <RequireAccount signedOut={<Templates />}>
                <DocList view="templates" />
              </RequireAccount>
            }
          />
          <Route
            path="/designs"
            element={
              <RequireAccount signedOut={<Templates space="designs" />}>
                <DocList view="designs" />
              </RequireAccount>
            }
          />
          <Route
            path="/shared"
            element={
              <RequireAccount>
                <DocList view="shared" />
              </RequireAccount>
            }
          />
          <Route path="/folder/:folderId" element={<FolderRoute />} />
          <Route
            path="/trash"
            element={
              <RequireAccount>
                <Trash />
              </RequireAccount>
            }
          />
          <Route path="/d/:docId" element={<ViewerRoute />} />
          <Route path="/d/:docId/:versionId" element={<ViewerRoute />} />
          <Route path="/signup" element={<SignUp />} />
          <Route
            path="/account"
            element={
              <RequireAccount>
                <Account />
              </RequireAccount>
            }
          />
          {/* Public on purpose: a visitor deciding about cookies must be
              able to read the policy without signing in first. */}
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/connect" element={<ConnectRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <CookieConsent />
      </main>
    </div>
  );
}
