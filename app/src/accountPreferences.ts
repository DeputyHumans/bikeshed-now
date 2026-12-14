// SPDX-License-Identifier: Apache-2.0
// Restore account analytics and error-report consent and seed an absent export default once per account (SPEC §15, §20).

import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { setAnalyticsOptOut } from "./analytics";
import { setMonitoringPreference } from "./monitoring";
import { DEPLOYMENT_MARKING } from "./config";
import { seedDefaultMarking, watchUser } from "./firestore";

export function useAccountPreferences(): boolean {
  const { user, gate, emailLower } = useAuth();
  const uid = user?.uid;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    void setAnalyticsOptOut(true);
    // Error reports wait, rather than drop, until the preference is known (monitoring.ts).
    setMonitoringPreference("unknown");
    if (gate === "signed_out") {
      void setAnalyticsOptOut(false);
      setMonitoringPreference("in");
      setReady(true);
      return;
    }
    if (gate !== "ready" || !uid) return;
    let active = true;
    const stop = watchUser(uid, (record) => {
      if (!active) return;
      void setAnalyticsOptOut(record?.analyticsOptOut === true);
      setMonitoringPreference(record?.analyticsOptOut === true ? "out" : "in");
      setReady(true);
      if (record?.defaultMarking === undefined && DEPLOYMENT_MARKING.enabled) {
        // Account reads keep working if an offline write cannot seed yet. The
        // transaction re-reads the record, so another tab's choice wins.
        void seedDefaultMarking(uid, emailLower, DEPLOYMENT_MARKING).catch(() => {});
      }
    }, () => {
      if (!active) return;
      void setAnalyticsOptOut(true);
      setMonitoringPreference("out");
      setReady(false);
    });
    return () => { active = false; stop(); void setAnalyticsOptOut(true); setMonitoringPreference("unknown"); };
  }, [gate, uid, emailLower]);
  return ready;
}
