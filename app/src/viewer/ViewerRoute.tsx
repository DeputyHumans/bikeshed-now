// SPDX-License-Identifier: Apache-2.0
// /d/:docId and /d/:docId/:versionId: the address turned into a document before the viewer mounts, and the bar set to its address now (SPEC §2, §7, ADR 0048).

import { useEffect } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";
import { signingInLabel } from "../components/AddressNotice";
import { NotHere } from "../components/NotHere";
import { Loading } from "../components/Spinner";
import { DocViewer } from "../pages/DocViewer";
import { markAddressMove } from "./addressMove";
import { ExplorerShell } from "./explorer";
import { useResolvedAddress } from "./resolve";

/** The part after `#` as the bar has it now: a deck writes it there without the router (useTarget). */
function liveHash(location: { pathname: string; hash: string }): string {
  return window.location.pathname === location.pathname ? window.location.hash : location.hash;
}

/**
 * The viewer is keyed on the docId, never on the address it was reached by,
 * so moving the bar to another address of the same document remounts
 * nothing: not the frame, not presence, not a comment being written.
 *
 * The explorer sits outside the key: the viewer is remounted for every
 * document, and the list of documents beside it is not (viewer/explorer.tsx).
 */
export function ViewerRoute() {
  const { docId: value = "", versionId } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, emailLower, gate, movingTo } = useAuth();
  const signedIn = gate === "ready" && Boolean(user);
  const { resolved, moveTo, dropArrival } = useResolvedAddress(value, {
    k: params.get("k") ?? "",
    uid: signedIn && user ? user.uid : null,
    emailLower: signedIn ? emailLower : null,
    settled: gate !== "loading",
  });
  const found = resolved.state === "found" ? resolved : null;
  const address = found?.address ?? null;

  // The bar names the address the document has now, keeping the version, the
  // key and the place in it. Through the router, so nothing that writes the
  // query later can put the old address back; and not counted as a new page.
  useEffect(() => {
    if (!address || address === value) return;
    const pathname = `/d/${address}${versionId ? `/${encodeURIComponent(versionId)}` : ""}`;
    markAddressMove(pathname);
    navigate({ pathname, search: location.search, hash: liveHash(location) }, { replace: true, state: location.state });
  }, [address, value, versionId, location, navigate]);

  // The viewer read it on mounting; a later mount, for another version, asks for itself.
  useEffect(() => {
    if (found?.arrival) dropArrival();
  }, [found?.arrival, dropArrival]);

  return (
    <ExplorerShell docId={found?.docId ?? ""}>
      {found ? (
        <DocViewer
          key={`${found.docId}:${versionId ?? "current"}`}
          docId={found.docId}
          address={found.address}
          arrival={found.arrival}
          onAddress={moveTo}
        />
      ) : resolved.state === "absent" ? (
        <NotHere />
      ) : (
        <Loading
          label={gate === "loading" ? signingInLabel(movingTo) : "Opening the document"}
          onRetry={() => window.location.reload()}
        />
      )}
    </ExplorerShell>
  );
}
