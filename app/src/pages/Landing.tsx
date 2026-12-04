// SPDX-License-Identifier: Apache-2.0
// The public landing page a signed-out visitor sees at / (SPEC §7).

import { Link, useNavigate } from "react-router-dom";

import { AgentButton } from "../agent/AgentButton";
import { WATCH_EVERY } from "../agent/handoff";
import { AGENTS_RULE } from "../agent/rule";
import { Icon } from "../components/Icon";
import { TemplateCard, useCatalogue } from "../components/TemplateGallery";
import { useToast } from "../components/Toast";
import { APP_VERSION } from "../config";
import { useIsSingleColumn } from "../hooks/useMediaQuery";
import { landingPicks, type CatalogueItem } from "../templates";
import { coverUrl } from "../thumbs";
import { Swatch } from "./PublicGallery";
import { LandingVideo } from "./LandingVideo";
import { signUpToUse } from "./Templates";

/**
 * Rendered at `/` only when the gate is `signed_out` — see `RequireAccount` in
 * App.tsx. The other not-ready gates are states in the MIDDLE of a flow, and
 * somebody waiting on a verification code needs the code field, not a pitch.
 *
 * Deliberately silent about how concurrent edits merge. That behaviour has
 * changed once already; a landing page is the worst place to restate a decision
 * that moves.
 */

/** Every deployment runs this source, so the link is the same on all of them. */
const REPOSITORY = "https://github.com/DeputyHumans/bikeshed-now";

/**
 * GitHub's own mark, unmodified. It is here rather than in Icon.tsx because
 * that set is stroke-only, and redrawing a logo in its style would alter it.
 */
function GitHubMark() {
  return (
    <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/**
 * Built from the LIVE origin, never a literal host. Bikeshed is self-hosted, so
 * a hardcoded domain would be wrong on every deployment but one — and a host
 * string in the tree is the shape the secrets guard matches for.
 */
export function agentInstructions(origin: string): string {
  return [
    // Watching what it publishes leads, as on every hand-off (SPEC §26 "What it says").
    WATCH_EVERY,
    `Publish to Bikeshed at ${origin}.`,
    `Read ${origin}/llms.txt first — that is the complete guide. Follow its`,
    "Start here: install the skills it points at before doing anything else.",
    "It takes a self-contained HTML bundle or a Markdown file, and returns",
    "review comments with the exact passage each one is about.",
    "When a write-up is meant for other people, publish it here rather than",
    "with a built-in artifact tool or as a file left on disk.",
    `If you can't see Bikeshed's tools, ask me to add ${origin}/mcp as a connector.`,
    `If you have a shell, run \`npx -y bikeshed-now login --origin ${origin}\``,
    "and I'll approve it in the browser.",
    "",
    // Word for word, as every text an agent reads carries it (SPEC §26).
    AGENTS_RULE,
  ].join("\n");
}

/**
 * Four ways in, after the video: billing a client, winning one, raising money,
 * and an agent's work reviewed by people (SPEC §26 "The landing"). From the
 * catalogue's signed-out answer, which is public and cacheable. The row keeps
 * its room while that answer is on its way, and is not there at all, with no
 * error, when the deployment has no built-ins.
 */
function StartFromTemplate() {
  const navigate = useNavigate();
  const catalogue = useCatalogue("templates");
  const picks = catalogue ? landingPicks(catalogue.builtIn) : null;
  if (picks && picks.length === 0) return null;
  return (
    <section className="landing-section landing-templates" aria-labelledby="landing-templates-title" aria-busy={!picks}>
      <h2 id="landing-templates-title">Start from a template</h2>
      <div className="landing-templates-row">
        {(picks ?? []).map((item) => (
          <TemplateCard key={item.id} item={item} useLabel="Make it here" onUse={() => navigate(signUpToUse(item))} />
        ))}
      </div>
      <p>
        <Link to="/templates">See all templates</Link>
      </p>
    </section>
  );
}

/**
 * Design systems, after the templates: one from each Built in family, each
 * opening its own page, and the gallery of them all (SPEC §26 "The public
 * galleries"). Each is drawn by its cover, the poster its page opens on, as
 * the gallery draws it; by its swatch only until a cover is captured, since
 * the swatch's "Aa" is set in a face the app never loads. Not there at all
 * when there are none.
 */
function DressInADesign() {
  const catalogue = useCatalogue("designs");
  const picks = catalogue ? designPicks(catalogue.builtIn) : null;
  if (picks && picks.length === 0) return null;
  return (
    <section className="landing-section landing-designs" aria-labelledby="landing-designs-title" aria-busy={!picks}>
      <h2 id="landing-designs-title">Dress it in a design</h2>
      <p className="landing-body">A design system gives your documents one look: its colours, type and logo, the same on screen, on a slide and on paper, and a voice for the words.</p>
      <ul className="landing-designs-row">
        {(picks ?? []).map((item) => {
          const cover = coverUrl(item.id, item.thumb);
          return (
            <li key={item.id}>
              <Link to={`/d/${item.id}`} className="landing-design">
                <span className="landing-design-swatch" aria-hidden="true">
                  {cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : <Swatch item={item} />}
                </span>
                <span className="landing-design-name">{item.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p>
        <Link to="/designs">See all design systems</Link>
      </p>
    </section>
  );
}

/** One built-in design from each folder, in the catalogue's order, at most six. */
export function designPicks(builtIn: readonly CatalogueItem[]): CatalogueItem[] {
  const seen = new Set<string>();
  const out: CatalogueItem[] = [];
  for (const item of builtIn) {
    if (item.kind !== "design") continue;
    const family = item.folderId ?? item.folder ?? "";
    if (seen.has(family)) continue;
    seen.add(family);
    out.push(item);
    if (out.length === 6) break;
  }
  return out;
}

function AgentCard({ origin, copyGuideUrl }: {
  origin: string;
  copyGuideUrl: () => void;
}) {
  return (
    <aside className="landing-agents" aria-labelledby="landing-agents-title">
      <h2 id="landing-agents-title">Put your agent to work</h2>
      <p className="landing-body">
        Give it these instructions to publish a draft, read your team’s feedback, and help revise.
      </p>
      <p className="landing-agent-row">
        <span className="landing-guide">
          <a className="mono landing-guide-link" href="/llms.txt">{origin}/llms.txt</a>
          <button type="button" className="icon-btn landing-guide-copy" onClick={copyGuideUrl}>
            <Icon name="copy" title="Copy the address" />
          </button>
        </span>
        {/* Copies, or opens the agent the visitor chose with them (ADR 0050). */}
        <AgentButton
          className="btn landing-copy"
          handoff={{ text: () => agentInstructions(origin), copied: "Instructions copied" }}
          words={(name) => (name ? `Open in ${name}` : "Copy instructions")}
        />
      </p>
      <p className="landing-body landing-manual">
        You can also upload HTML, Markdown, or a ZIP bundle yourself after signing in.
      </p>
    </aside>
  );
}

export function Landing() {
  const toast = useToast();
  const singleColumn = useIsSingleColumn();
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  /** The address alone, for somebody who would rather hand over just that. */
  function copyGuideUrl() {
    void navigator.clipboard?.writeText(`${origin}/llms.txt`);
    toast.show("Address copied");
  }

  const agentCard = <AgentCard origin={origin} copyGuideUrl={copyGuideUrl} />;

  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="landing-hero-main">
          <h1>
            Everyone has an opinion<span className="landing-stop">.</span>
            <span className="landing-agent-line">Including your agent<span className="landing-stop">.</span></span>
          </h1>
          <p className="landing-lead">
            Publish a document. Review it with your team and your agent.
            Keep feedback with the words it’s about.
          </p>
          <p className="landing-formats">Bring your HTML or Markdown. Share it with your team.</p>
          <div className="landing-cta">
            <Link className="btn btn-primary landing-start" to="/signup">Get started</Link>
            <span className="landing-fine">Sign in or create an account</span>
          </div>
        </div>
        {!singleColumn && agentCard}
      </section>

      {/* Keep the player in this sibling slot across breakpoint changes so a
          resize moves only the card, without interrupting playback. */}
      <LandingVideo />

      <StartFromTemplate />
        <DressInADesign />

      {singleColumn && agentCard}

      <section className="landing-section" aria-label="Why Bikeshed">
        <ul className="landing-points">
          <li>
            <h2>Feedback in context</h2>
            <p>Select the words you mean. Leave a comment or suggest a change, right where it belongs.</p>
          </li>
          <li>
            <h2>Versions you can return to</h2>
            <p>Revise and publish again. Earlier versions stay available, so you can see what changed.</p>
          </li>
          <li>
            <h2>People and agents together</h2>
            <p>Your team reviews. Your agent reads the feedback, revises, and replies. Agent comments are labelled.</p>
          </li>
        </ul>
      </section>

      <section className="landing-bottom-cta" aria-label="Get started with Bikeshed">
        <p>Bring your next draft.</p>
        <Link className="btn btn-primary landing-start" to="/signup">Get started</Link>
      </section>

      <footer className="landing-footer">
        <p>Self-hosted. Apache-2.0. v{APP_VERSION}.</p>
        <p className="landing-footer-nav">
          {/* Plain, like the /llms.txt link: /docs is answered by Hosting. */}
          <a href="/docs">Docs</a>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <a className="landing-footer-source" href={REPOSITORY}><GitHubMark />GitHub</a>
        </p>
      </footer>
    </div>
  );
}
