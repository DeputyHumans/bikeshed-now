// SPDX-License-Identifier: Apache-2.0
// `/templates`, `/designs` and a platform folder for somebody signed out: Built in, a level at a time as the workspace draws it, and Use through sign-up (SPEC §26).

import { Link, useNavigate, useParams } from "react-router-dom";

import { Breadcrumb } from "../components/Breadcrumb";
import { Icon } from "../components/Icon";
import { CardSkeletons } from "../components/Spinner";
import { TemplateCard } from "../components/TemplateGallery";
import { USE_INTENT, type Catalogue, type CatalogueItem } from "../templates";
import type { FolderMeta } from "../types";
import { usePlatform } from "../workspace/platform";
import { SPACE } from "../workspace/spaces";
import { SharedFolder } from "./SharedFolder";

/** Where Use takes somebody who has no account yet: sign-up, then back to the panel for this template. */
export function signUpToUse(item: Pick<CatalogueItem, "id">): string {
  const back = `/templates?${USE_INTENT}=${encodeURIComponent(item.id)}`;
  return `/signup?next=${encodeURIComponent(back)}`;
}

const INTRO = {
  template: "Start a document from one, here or with your agent.",
  design: "Give a document its colours, type and logo with one, here or with your agent.",
} as const;

const NONE_YET = {
  template: "There are no templates here yet.",
  design: "There are no design systems here yet.",
} as const;

/**
 * One level of the platform tree: its trail from its space, the folders in
 * it and what is filed in it, as the workspace draws a folder, with nothing
 * that files or shares, because there is no account to do it with.
 */
function PublicLevel({
  kind,
  folderId,
  catalogue,
  trail,
}: {
  kind: "template" | "design";
  folderId: string | null;
  catalogue: Catalogue | null;
  /** The platform folders as records, for the trail. */
  trail: FolderMeta[];
}) {
  const navigate = useNavigate();
  const folder = folderId ? catalogue?.folders.find((f) => f.folderId === folderId) : undefined;
  const folders = (catalogue?.folders ?? [])
    .filter((f) => f.kind === kind && f.parentId === folderId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const items = (catalogue?.builtIn ?? []).filter((i) => i.kind === kind && (i.folderId ?? null) === folderId);
  return (
    <div className="public-templates">
      {folder ? <Breadcrumb folderId={folder.folderId} folders={trail} kind={kind} /> : null}
      <h1 className="workspace-title">{folder ? folder.name : SPACE[kind].name}</h1>
      {folder ? null : (
        <p className="landing-body">
          {INTRO[kind]} <Link to="/signup">Sign in</Link> to keep what you make.
        </p>
      )}
      {!catalogue ? (
        <CardSkeletons />
      ) : !folders.length && !items.length ? (
        <p className="field-hint">{folder ? "Nothing here yet." : NONE_YET[kind]}</p>
      ) : (
        <>
          {folders.length ? (
            <div className="doc-grid">
              {folders.map((f) => (
                <div className="doc-card" key={f.folderId}>
                  <div className="doc-card-head">
                    <Link to={`/folder/${f.folderId}`} className="doc-card-title">
                      <Icon name="folder" size={15} /> {f.name}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {items.length ? (
            <div className="doc-grid">
              {items.map((item) => (
                <TemplateCard key={item.id} item={item} onUse={kind === "template" ? (i) => navigate(signUpToUse(i)) : undefined} />
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/**
 * A public page: it reads nothing but `GET /template`, whose signed-out
 * answer is the public platform folders and what they hold, the same for
 * everybody and cacheable.
 */
export function Templates({ space = "templates" }: { space?: "templates" | "designs" }) {
  const { catalogue, platform } = usePlatform(true);
  return <PublicLevel kind={space === "designs" ? "design" : "template"} folderId={null} catalogue={catalogue} trail={platform.folders} />;
}

/**
 * `/folder/<id>` signed out: a platform folder is drawn as Built in is
 * everywhere, and any other folder is the shared-folder page's to open by
 * its link (SPEC §17). Which it is waits on the listing.
 */
export function PublicFolder() {
  const { folderId = "" } = useParams();
  const { catalogue, platform } = usePlatform(true);
  if (!catalogue) {
    return (
      <div className="public-templates">
        <CardSkeletons />
      </div>
    );
  }
  const folder = catalogue.folders.find((f) => f.folderId === folderId);
  if (!folder) return <SharedFolder />;
  return <PublicLevel kind={folder.kind} folderId={folder.folderId} catalogue={catalogue} trail={platform.folders} />;
}
