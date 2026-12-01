// SPDX-License-Identifier: Apache-2.0
// One page view for each page opened, logged as its route's pattern (SPEC §15).

import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { initAnalytics, logPageView } from "./analytics";
import { useAccountPreferences } from "./accountPreferences";
import { takeAddressMove } from "./viewer/addressMove";

/**
 * Log route changes as PATTERNS. Never the concrete path (SPEC §15).
 *
 * The viewer replacing the address a document was opened at with the one it
 * has now is the same page, already counted (ADR 0048). If nothing has been
 * counted yet, because consent was still being read, it is the first view.
 */
export function useRouteAnalytics() {
  const location = useLocation();
  const preferencesReady = useAccountPreferences();
  const counted = useRef(false);
  useEffect(() => {
    if (!preferencesReady) return;
    initAnalytics();
    if (takeAddressMove(location.pathname) && counted.current) return;
    counted.current = true;
    logPageView(location.pathname);
  }, [location.pathname, preferencesReady]);
}
