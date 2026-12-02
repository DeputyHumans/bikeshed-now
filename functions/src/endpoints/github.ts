// SPDX-License-Identifier: Apache-2.0
// The GitHub sync endpoint: who may use it, and the ops later stages add (SPEC §2, §27).

import { onRequest } from "firebase-functions/v2/https";
import { PLAIN } from "./runtime";
import { noStore, rejectMethod } from "../lib/http";
import { resolveCaller } from "../lib/actor";
import { githubAllowed } from "../lib/github/flag";

/**
 * `GET /github` answers `{ available }`, per caller and uncached. `POST` is
 * for the ops later stages add: a caller who may not use sync gets a bare 404,
 * as if there were nothing here, and one who may gets 400 until an op exists.
 */
export const github = onRequest(PLAIN, async (req, res) => {
  noStore(res);
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  const caller = await resolveCaller(req);
  const allowed = githubAllowed(caller?.emailLower);
  if (req.method === "GET") {
    res.status(200).json({ available: allowed });
    return;
  }
  if (!allowed) {
    res.status(404).end();
    return;
  }
  res.status(400).json({ error: "unknown op" });
});
