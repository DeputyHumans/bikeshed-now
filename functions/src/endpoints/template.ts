// SPDX-License-Identifier: Apache-2.0
// GET /template, GET /templates.md and POST /template: the catalogue, and using a template (SPEC §2, §26).

import type { Request } from "firebase-functions/v2/https";
import type { Response } from "express";
import { actorFrom, resolveCaller } from "../lib/actor";
import { capCatalogue, catalogueMarkdown, listCatalogue, pageCatalogue, readSource, sourceCounts } from "../lib/catalogue";
import { parseFacetFilter } from "../lib/design/facets";
import { badRequest, jsonBody, noStore, rejectMethod, strParam } from "../lib/http";
import { publicOrigin } from "../config";
import { useTemplate } from "../lib/templates";
import { db } from "./runtime";

/** How long a signed-out answer, the built-ins alone, may be kept: the landing reads it on every visit. */
export const CATALOGUE_CACHE_SECONDS = 300;

/**
 * Paths of `createDoc`, as `/media` and `/design` are, so they need no function
 * of their own. The list answers anyone: signed out, the built-in catalogue,
 * the same for everybody and cacheable; signed in, theirs too, never cached.
 */
export async function handleTemplate(req: Request, res: Response): Promise<void> {
  if (req.path === "/templates.md") {
    if (rejectMethod(req, res, ["GET"])) return;
    const { builtIn } = await listCatalogue(db(), null);
    res.setHeader("Cache-Control", `public, max-age=${CATALOGUE_CACHE_SECONDS}`);
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(catalogueMarkdown(publicOrigin(), builtIn));
    return;
  }
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  const caller = await resolveCaller(req);

  if (req.method === "GET") {
    const space = strParam(req, "space");
    const kinds: Array<"template" | "design"> = space === "templates" ? ["template"] : space === "designs" ? ["design"] : ["template", "design"];
    // Counted and paged before any cut, so every design the caller may use is reached (§25).
    const whole = await listCatalogue(db(), caller, { kinds, query: strParam(req, "q"), facets: parseFacetFilter(strParam(req, "facets")), whole: true });
    if (caller) noStore(res);
    else res.setHeader("Cache-Control", `public, max-age=${CATALOGUE_CACHE_SECONDS}`);
    // A picker's page of one source, with every source's count beside it (§25).
    const source = readSource(strParam(req, "source"));
    if (source) {
      const seen = caller ? whole : { ...whole, yours: [], shared: [], usedBefore: [], recent: [] };
      res.status(200).json({ ...pageCatalogue(seen, source, strParam(req, "cursor")), sources: sourceCounts(seen), folders: seen.folders, maintains: caller ? whole.maintains : false });
      return;
    }
    const catalogue = capCatalogue(whole);
    // Signed in, how many each list holds beside it, so a list cut short says so.
    res.status(200).json(caller ? { ...catalogue, sources: sourceCounts(whole) } : { builtIn: catalogue.builtIn, folders: catalogue.folders, maintains: false });
    return;
  }

  noStore(res);
  if (!caller) {
    res.status(401).end();
    return;
  }
  const body = jsonBody(req) as Record<string, unknown> | null;
  if (body?.op !== "use") {
    badRequest(res, 'op must be "use"');
    return;
  }
  const design = body.design === undefined ? undefined : body.design === null || body.design === "none" ? null : String(body.design);
  const made = await useTemplate({
    db: db(),
    caller,
    actor: actorFrom(caller, req),
    template: body.templateId,
    k: typeof body.k === "string" ? body.k : null,
    title: typeof body.title === "string" ? body.title : "",
    folderId: body.folderId ?? null,
    design,
    ...(typeof body.docId === "string" && body.docId ? { docId: body.docId } : {}),
  });
  if ("status" in made) {
    res.status(made.status).json({ error: made.error });
    return;
  }
  res.status(200).json(made);
}
