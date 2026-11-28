// SPDX-License-Identifier: Apache-2.0
// `/templates` for somebody signed out: the built-in catalogue, and Use through sign-up (SPEC §26).

import { Link, useNavigate } from "react-router-dom";

import { TemplateGallery, useCatalogue } from "../components/TemplateGallery";
import { USE_INTENT, type CatalogueItem } from "../templates";

/** Where Use takes somebody who has no account yet: sign-up, then back to the panel for this template. */
export function signUpToUse(item: Pick<CatalogueItem, "id">): string {
  const back = `/templates?${USE_INTENT}=${encodeURIComponent(item.id)}`;
  return `/signup?next=${encodeURIComponent(back)}`;
}

/**
 * A public page: it reads nothing but `GET /template`, whose signed-out answer
 * is the built-ins alone, the same for everybody and cacheable.
 */
export function Templates() {
  const navigate = useNavigate();
  const catalogue = useCatalogue("templates");
  return (
    <div className="public-templates">
      <h1 className="workspace-title">Templates</h1>
      <p className="landing-body">
        Start a document from one, here or with your agent. <Link to="/signup">Sign in</Link> to keep what you make.
      </p>
      <TemplateGallery
        catalogue={catalogue ? { ...catalogue, usedBefore: [] } : null}
        onUse={(item) => navigate(signUpToUse(item))}
      />
      {catalogue && !catalogue.builtIn.length ? <p className="field-hint">There are no templates here yet.</p> : null}
    </div>
  );
}
