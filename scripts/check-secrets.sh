#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Five tiers of guard against a secret or a deployment binding reaching the tree (SPEC §12).
set -uo pipefail

# Everything here matches by SHAPE, never by name.
#
# The predecessor of this file kept a list of literal strings that must not
# appear. A list like that has to be committed to be useful, and committing it
# publishes the very words it exists to suppress — it is its own first leak. It
# also cannot catch anything nobody thought to add.
#
# A shape has neither problem. `AIza…` is an API key whoever minted it, and a
# project rename cannot quietly reintroduce a binding that is matched on its
# form rather than its spelling.
#
# Why `git grep` and not `grep -r`:
#   - it searches TRACKED files only, so gitignored build output and untracked
#     scratch cannot fail CI, and a string in app/dist is irrelevant because
#     app/dist is never committed;
#   - `-I` skips binaries, which tier 5 then handles deliberately rather than by
#     accident;
#   - it is present on every runner that has git, which is all of them.

cd "$(dirname "$0")/.." || exit 1

RED=$'\033[31m'; GREEN=$'\033[32m'; DIM=$'\033[2m'; OFF=$'\033[0m'
if [ ! -t 1 ]; then RED=""; GREEN=""; DIM=""; OFF=""; fi

failures=0
# This file necessarily contains every pattern it looks for, so it is the one
# path excluded from the content scans. It is also the one path nobody else
# reviews for them, which is why it holds patterns and never examples.
SELF=':!scripts/check-secrets.sh'
TMP="$(mktemp)"; TMP2="$(mktemp)"
trap 'rm -f "$TMP" "$TMP2"' EXIT

fail() {
  failures=$((failures + 1))
  printf '%scheck-secrets: %s%s\n' "$RED" "$1" "$OFF"
}

note() { printf '%s  %s%s\n' "$DIM" "$1" "$OFF"; }

# `allow` is a second pattern whose matches are forgiven. It exists so a tier
# can be PRECISE rather than excluding whole files: an emulator-only `demo-`
# host is fine, a real one is not, and excluding app/.env.example wholesale
# would have hidden both.
check_shape() {
  local label="$1" pattern="$2" allow="${3:-}"
  if git grep -I -n -E -- "$pattern" -- "$SELF" >"$TMP" 2>/dev/null; then
    if [ -n "$allow" ]; then
      grep -v -E -- "$allow" "$TMP" >"$TMP2" || true
      mv "$TMP2" "$TMP"
    fi
    if [ -s "$TMP" ]; then
      fail "$label"
      head -5 "$TMP" | while IFS= read -r line; do note "$line"; done
    fi
  fi
}

check_filename() {
  local label="$1" pattern="$2" allow="${3:-^$}"
  if git ls-files | grep -E -- "$pattern" | grep -v -E -- "$allow" >"$TMP" 2>/dev/null; then
    if [ -s "$TMP" ]; then
      fail "$label"
      head -5 "$TMP" | while IFS= read -r line; do note "$line"; done
    fi
  fi
}

# ---------------------------------------------------------------------------
# 1. DEPLOYMENT BINDINGS.
#
#    The code here is deployment-agnostic. What must never be committed is the
#    binding between this source and one particular Firebase project, and every
#    form of that binding has a recognizable shape.
# ---------------------------------------------------------------------------
# A Firebase host. `demo-` prefixed ids are emulator-only — Firebase refuses to
# point one at a real backend — so they are the one safe form.
check_shape "a Firebase Hosting or Storage hostname" \
  '[a-z0-9-]+\.(web\.app|firebaseapp\.com|firebasestorage\.app|appspot\.com)' \
  'demo-[a-z0-9-]+\.(web\.app|firebaseapp\.com|firebasestorage\.app|appspot\.com)'

# A literal bucket name. A template (gs://${bucket}, gs://<name>) is how the
# scripts and the documentation legitimately talk about one.
check_shape "a literal gs:// bucket name" \
  'gs://[a-z0-9][a-z0-9._-]*' \
  'gs://(\$|<|\{|demo-)'

check_shape "a Google API key" 'AIza[0-9A-Za-z_-]{20,}' ''

check_shape "a Firebase app id" '[0-9]{9,}:web:[0-9a-f]{8,}' '[0]{9,}:web:[0]{8,}'

check_shape "an Analytics measurement id" 'G-[A-Z0-9]{8,}' ''

# A trusted identity issuer (ADR 0026). Its URL ends in an id that names one
# organisation, so it lives in BIKESHED_ID_JAG_ISSUERS and never in the tree.
# Documentation writes the id as a placeholder, which this does not match.
check_shape "an organisation's identity issuer id" 'issuers/iss_[a-z0-9]{12,}' ''

# A Sentry DSN (ADR 0059): a 32-digit hex key, an at sign, then an ingest host
# whose first label is the letter o and the organisation's number. It names
# one organisation's project, so it lives in the deployment's env files and
# GitHub secrets. Documentation writes the key and the number as placeholders.
check_shape "a Sentry DSN" '[0-9a-f]{32}@o[0-9]+\.ingest\.' ''

# .firebaserc is the file Firebase writes unprompted on `firebase use`, and it
# is the binding in its purest form. It is gitignored; this catches a --force.
check_filename "a tracked .firebaserc binds this source to one project" \
  '(^|/)\.firebaserc$'

# ---------------------------------------------------------------------------
# 2. CREDENTIALS.
#
#    Not one of these belongs in any repository, so unlike tier 1 there is no
#    legitimate form to allow through.
# ---------------------------------------------------------------------------
check_shape "an OpenAI-shaped API key"  '(^|[^A-Za-z0-9])sk-[A-Za-z0-9]{20,}' ''
check_shape "a GitHub token"            '(gh[pousr]|github_pat)_[A-Za-z0-9_]{20,}' ''
check_shape "a Slack token"             'xox[baprs]-[A-Za-z0-9-]{10,}' ''
check_shape "a Sentry token"            'sntry[a-z]_[A-Za-z0-9+/=_-]{20,}' ''
check_shape "an AWS access key id"      '(^|[^A-Z0-9])AKIA[0-9A-Z]{16}([^0-9A-Z]|$)' ''
check_shape "a private key block"       'BEGIN( [A-Z]+)? PRIVATE KEY' ''
check_shape "a service-account key"     '"(private_key|private_key_id)"[[:space:]]*:' ''
check_shape "a service-account marker"  '"type"[[:space:]]*:[[:space:]]*"service_account"' ''

# A dotenv file is where a real credential lands first. They are gitignored;
# only the .example variants may be tracked. This catches a --force.
check_filename "a tracked dotenv file" \
  '(^|/)\.env($|\.)' \
  '\.example$'

check_filename "a tracked key or service-account file" \
  '(^|/)(service-account[^/]*\.json|[^/]*\.(pem|p12|pfx)|id_(rsa|dsa|ecdsa|ed25519))$'

# ---------------------------------------------------------------------------
# 3. THIS MACHINE'S PATHS. Keeps the working directory's own name, a
#    contributor's home and temp folders, and sibling checkouts out of tracked
#    content, sourcemaps, documentation and commit messages. A path such as
#    `/tmp/bikeshed-ops` that a workflow or a doc tells somebody to use is an
#    instruction, not a place on one machine, so the temp shapes below are the
#    ones only a real session produces.
# ---------------------------------------------------------------------------
LOCAL_PATH_SHAPES='/(Users|home)/[a-z][a-z0-9_-]*/|/private/(tmp|var)/[A-Za-z0-9]|/var/folders/[a-z0-9_+-]{2}/[A-Za-z0-9]|/tmp/claude-[0-9]+/|[A-Za-z]:\\Users\\[A-Za-z]'
check_shape "an absolute local path" "$LOCAL_PATH_SHAPES" ''

# The names of the checkouts beside this one come from git at run time and are
# never written here, which would itself name them.
while IFS= read -r wt; do
  name="${wt##*/}"
  [ -n "$name" ] || continue
  escaped="$(printf '%s' "$name" | sed 's/[][\.*^$+?(){}|/]/\\&/g')"
  check_shape "a sibling checkout's folder" "(^|[^A-Za-z0-9_.-])(\\.\\./|/tmp/)${escaped}" ''
done < <(git worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p')

if git rev-parse HEAD >/dev/null 2>&1; then
  if git log HEAD --format='%h %B' | grep -E -- "$LOCAL_PATH_SHAPES" >"$TMP" 2>/dev/null; then
    fail "an absolute local path is in a commit message"
    head -5 "$TMP" | while IFS= read -r line; do note "$line"; done
  fi
fi

# ---------------------------------------------------------------------------
# 4. ATTRIBUTION TRAILERS. Nothing about how this was written belongs in the
#    permanent record of what it is, and an author field cannot be corrected
#    without rewriting history.
# ---------------------------------------------------------------------------
if git rev-parse HEAD >/dev/null 2>&1; then
  if git log --all --format='%b' | grep -i -E '^(co-authored-by|claude-session|generated-by):' >/dev/null 2>&1; then
    fail "an attribution trailer is present in git history"
  fi
fi

# ---------------------------------------------------------------------------
# 5. BINARY ALLOWLIST. Tiers 1-3 skip binaries with -I, so a key pasted into
#    PNG metadata would be invisible to every other tier. Rather than trying to
#    parse every format, the set of tracked binaries is pinned: a new one has to
#    be added here consciously, by somebody who has looked at it.
# ---------------------------------------------------------------------------
EXPECTED_BINARIES="app/public/brand/apple-touch-icon.png
app/public/brand/icon-192.png
app/public/brand/icon-512.png
app/public/brand/og-default.png
app/public/fonts/bikeshed-sans-var.woff2
claude-plugin/.claude-plugin/icon.png
content/designs/quiet-and-classic/accessible/bundle/fonts/accessible-mono.woff2
content/designs/quiet-and-classic/accessible/bundle/fonts/accessible-sans-italic.woff2
content/designs/quiet-and-classic/accessible/bundle/fonts/accessible-sans.woff2
content/designs/quiet-and-classic/bikeshed/bundle/fonts/bikeshed-sans-italic.woff2
content/designs/quiet-and-classic/bikeshed/bundle/fonts/bikeshed-sans-var.woff2
content/designs/quiet-and-classic/classic/bundle/fonts/classic-serif-bold.woff2
content/designs/quiet-and-classic/classic/bundle/fonts/classic-serif.woff2
content/designs/quiet-and-classic/classic/bundle/fonts/classic-text-italic.woff2
content/designs/quiet-and-classic/classic/bundle/fonts/classic-text.woff2
content/designs/editorial-and-print/editorial/bundle/fonts/editorial-display.woff2
content/designs/editorial-and-print/editorial/bundle/fonts/editorial-text-italic.woff2
content/designs/editorial-and-print/editorial/bundle/fonts/editorial-text.woff2
content/designs/tech-and-product/technical/bundle/fonts/technical-mono-semibold.woff2
content/designs/tech-and-product/technical/bundle/fonts/technical-mono.woff2
content/designs/tech-and-product/technical/bundle/fonts/technical-sans-italic.woff2
content/designs/tech-and-product/technical/bundle/fonts/technical-sans.woff2
content/designs/bold-and-loud/broadside/bundle/fonts/broadside-display.woff2
content/designs/bold-and-loud/broadside/bundle/fonts/broadside-text-italic.woff2
content/designs/bold-and-loud/broadside/bundle/fonts/broadside-text.woff2
content/designs/warm-and-crafted/earthen/bundle/fonts/earthen-display.woff2
content/designs/warm-and-crafted/earthen/bundle/fonts/earthen-text-italic.woff2
content/designs/warm-and-crafted/earthen/bundle/fonts/earthen-text.woff2
content/designs/tech-and-product/nightglow/bundle/fonts/nightglow-display.woff2
content/designs/tech-and-product/nightglow/bundle/fonts/nightglow-mono.woff2
content/designs/tech-and-product/nightglow/bundle/fonts/nightglow-text-italic.woff2
content/designs/tech-and-product/nightglow/bundle/fonts/nightglow-text.woff2
content/designs/luxe-and-fashion/silverpoint/bundle/fonts/silverpoint-display-italic.woff2
content/designs/luxe-and-fashion/silverpoint/bundle/fonts/silverpoint-display.woff2
content/designs/luxe-and-fashion/silverpoint/bundle/fonts/silverpoint-text-italic.woff2
content/designs/luxe-and-fashion/silverpoint/bundle/fonts/silverpoint-text.woff2
content/designs/editorial-and-print/sunday-supplement/bundle/fonts/sunday-supplement-display.woff2
content/designs/editorial-and-print/sunday-supplement/bundle/fonts/sunday-supplement-text-italic.woff2
content/designs/editorial-and-print/sunday-supplement/bundle/fonts/sunday-supplement-text.woff2
content/designs/editorial-and-print/two-ink/bundle/fonts/two-ink-display.woff2
content/designs/editorial-and-print/two-ink/bundle/fonts/two-ink-text-italic.woff2
content/designs/editorial-and-print/two-ink/bundle/fonts/two-ink-text.woff2
content/designs/editorial-and-print/zine-machine/bundle/fonts/zine-machine-display.woff2
content/designs/editorial-and-print/zine-machine/bundle/fonts/zine-machine-mono-bold.woff2
content/designs/editorial-and-print/zine-machine/bundle/fonts/zine-machine-mono.woff2
content/designs/editorial-and-print/zine-machine/bundle/fonts/zine-machine-text-italic.woff2
content/designs/editorial-and-print/zine-machine/bundle/fonts/zine-machine-text.woff2
content/designs/quiet-and-classic/ledgerline/bundle/fonts/ledgerline-display-semibold.woff2
content/designs/quiet-and-classic/ledgerline/bundle/fonts/ledgerline-display.woff2
content/designs/quiet-and-classic/ledgerline/bundle/fonts/ledgerline-text-italic.woff2
content/designs/quiet-and-classic/ledgerline/bundle/fonts/ledgerline-text.woff2
content/designs/quiet-and-classic/timetable/bundle/fonts/timetable-italic.woff2
content/designs/quiet-and-classic/timetable/bundle/fonts/timetable.woff2
content/designs/editorial-and-print/broadsheet/bundle/fonts/broadsheet-display.woff2
content/designs/editorial-and-print/broadsheet/bundle/fonts/broadsheet-text-bold.woff2
content/designs/editorial-and-print/broadsheet/bundle/fonts/broadsheet-text-italic.woff2
content/designs/editorial-and-print/broadsheet/bundle/fonts/broadsheet-text.woff2
content/designs/editorial-and-print/field-notes/bundle/fonts/field-notes-display.woff2
content/designs/editorial-and-print/field-notes/bundle/fonts/field-notes-text-italic.woff2
content/designs/editorial-and-print/field-notes/bundle/fonts/field-notes-text.woff2
content/designs/tech-and-product/blueprint/bundle/fonts/blueprint-display.woff2
content/designs/tech-and-product/blueprint/bundle/fonts/blueprint-text-italic.woff2
content/designs/tech-and-product/blueprint/bundle/fonts/blueprint-text.woff2
content/designs/tech-and-product/terminal-velocity/bundle/fonts/terminal-velocity-display.woff2
content/designs/tech-and-product/terminal-velocity/bundle/fonts/terminal-velocity-mono-bold.woff2
content/designs/tech-and-product/terminal-velocity/bundle/fonts/terminal-velocity-mono.woff2
content/designs/tech-and-product/terminal-velocity/bundle/fonts/terminal-velocity-text-bold.woff2
content/designs/tech-and-product/terminal-velocity/bundle/fonts/terminal-velocity-text-italic.woff2
content/designs/tech-and-product/terminal-velocity/bundle/fonts/terminal-velocity-text.woff2
content/designs/luxe-and-fashion/perfumery/bundle/fonts/perfumery-display.woff2
content/designs/luxe-and-fashion/perfumery/bundle/fonts/perfumery-text-italic.woff2
content/designs/luxe-and-fashion/perfumery/bundle/fonts/perfumery-text.woff2
content/designs/luxe-and-fashion/velvet-rope/bundle/fonts/velvet-rope-display.woff2
content/designs/luxe-and-fashion/velvet-rope/bundle/fonts/velvet-rope-text-italic.woff2
content/designs/luxe-and-fashion/velvet-rope/bundle/fonts/velvet-rope-text.woff2
content/designs/warm-and-crafted/hearth/bundle/fonts/hearth-display.woff2
content/designs/warm-and-crafted/hearth/bundle/fonts/hearth-text-italic.woff2
content/designs/warm-and-crafted/hearth/bundle/fonts/hearth-text.woff2
content/designs/bold-and-loud/neo-brutal/bundle/fonts/neo-brutal-display.woff2
content/designs/bold-and-loud/neo-brutal/bundle/fonts/neo-brutal-text-italic.woff2
content/designs/bold-and-loud/neo-brutal/bundle/fonts/neo-brutal-text.woff2
content/designs/bold-and-loud/poster-child/bundle/fonts/poster-child-display.woff2
content/designs/bold-and-loud/poster-child/bundle/fonts/poster-child-text-bold-italic.woff2
content/designs/bold-and-loud/poster-child/bundle/fonts/poster-child-text-bold.woff2
content/designs/bold-and-loud/poster-child/bundle/fonts/poster-child-text-italic.woff2
content/designs/bold-and-loud/poster-child/bundle/fonts/poster-child-text.woff2
content/designs/bold-and-loud/stadium/bundle/fonts/stadium-display.woff2
content/designs/bold-and-loud/stadium/bundle/fonts/stadium-text-italic.woff2
content/designs/bold-and-loud/stadium/bundle/fonts/stadium-text.woff2
content/designs/tech-and-product/spec-sheet/bundle/fonts/spec-sheet-display.woff2
content/designs/tech-and-product/spec-sheet/bundle/fonts/spec-sheet-text-italic.woff2
content/designs/tech-and-product/spec-sheet/bundle/fonts/spec-sheet-text.woff2
content/designs/bold-and-loud/clearance-sale/bundle/fonts/clearance-sale-display.woff2
content/designs/bold-and-loud/clearance-sale/bundle/fonts/clearance-sale-headline.woff2
content/designs/bold-and-loud/clearance-sale/bundle/fonts/clearance-sale-text-bold-italic.woff2
content/designs/bold-and-loud/clearance-sale/bundle/fonts/clearance-sale-text-bold.woff2
content/designs/bold-and-loud/clearance-sale/bundle/fonts/clearance-sale-text-italic.woff2
content/designs/bold-and-loud/clearance-sale/bundle/fonts/clearance-sale-text.woff2
content/designs/warm-and-crafted/ceramics/bundle/fonts/ceramics-display.woff2
content/designs/warm-and-crafted/ceramics/bundle/fonts/ceramics-text-italic.woff2
content/designs/warm-and-crafted/ceramics/bundle/fonts/ceramics-text.woff2
content/designs/warm-and-crafted/letterpress/bundle/fonts/letterpress-display.woff2
content/designs/warm-and-crafted/letterpress/bundle/fonts/letterpress-text-italic.woff2
content/designs/warm-and-crafted/letterpress/bundle/fonts/letterpress-text.woff2
content/designs/warm-and-crafted/market-stall/bundle/fonts/market-stall-display.woff2
content/designs/warm-and-crafted/market-stall/bundle/fonts/market-stall-text-italic.woff2
content/designs/warm-and-crafted/market-stall/bundle/fonts/market-stall-text.woff2
content/designs/warm-and-crafted/sourdough/bundle/fonts/sourdough-display.woff2
content/designs/warm-and-crafted/sourdough/bundle/fonts/sourdough-text-italic.woff2
content/designs/warm-and-crafted/sourdough/bundle/fonts/sourdough-text.woff2
content/designs/luxe-and-fashion/concierge/bundle/fonts/concierge-display.woff2
content/designs/luxe-and-fashion/concierge/bundle/fonts/concierge-text-italic.woff2
content/designs/luxe-and-fashion/concierge/bundle/fonts/concierge-text.woff2
content/designs/playful/bureaucracy-deluxe/bundle/fonts/bureaucracy-deluxe-display.woff2
content/designs/playful/bureaucracy-deluxe/bundle/fonts/bureaucracy-deluxe-text-bold-italic.woff2
content/designs/playful/bureaucracy-deluxe/bundle/fonts/bureaucracy-deluxe-text-bold.woff2
content/designs/playful/bureaucracy-deluxe/bundle/fonts/bureaucracy-deluxe-text-italic.woff2
content/designs/playful/bureaucracy-deluxe/bundle/fonts/bureaucracy-deluxe-text-semibold.woff2
content/designs/playful/bureaucracy-deluxe/bundle/fonts/bureaucracy-deluxe-text.woff2
content/designs/playful/mild-panic/bundle/fonts/mild-panic-italic.woff2
content/designs/playful/mild-panic/bundle/fonts/mild-panic.woff2
content/designs/playful/sticker-book/bundle/fonts/sticker-book-display.woff2
content/designs/playful/sticker-book/bundle/fonts/sticker-book-text-italic.woff2
content/designs/playful/sticker-book/bundle/fonts/sticker-book-text.woff2
content/designs/experimental/grain-field/bundle/fonts/grain-field-display-italic.woff2
content/designs/experimental/grain-field/bundle/fonts/grain-field-display.woff2
content/designs/experimental/grain-field/bundle/fonts/grain-field-text-italic.woff2
content/designs/experimental/grain-field/bundle/fonts/grain-field-text.woff2
content/designs/nature/alpine/bundle/fonts/alpine-display-medium.woff2
content/designs/nature/alpine/bundle/fonts/alpine-display-semibold.woff2
content/designs/nature/alpine/bundle/fonts/alpine-text-bold-italic.woff2
content/designs/nature/alpine/bundle/fonts/alpine-text-bold.woff2
content/designs/nature/alpine/bundle/fonts/alpine-text-italic.woff2
content/designs/nature/alpine/bundle/fonts/alpine-text.woff2
content/designs/nature/moss/bundle/fonts/moss-display.woff2
content/designs/nature/moss/bundle/fonts/moss-text-italic.woff2
content/designs/nature/moss/bundle/fonts/moss-text.woff2
content/designs/nature/orchard/bundle/fonts/orchard-display.woff2
content/designs/nature/orchard/bundle/fonts/orchard-text-italic.woff2
content/designs/nature/orchard/bundle/fonts/orchard-text.woff2
content/designs/nature/tidepool/bundle/fonts/tidepool-display.woff2
content/designs/nature/tidepool/bundle/fonts/tidepool-text-bold-italic.woff2
content/designs/nature/tidepool/bundle/fonts/tidepool-text-bold.woff2
content/designs/nature/tidepool/bundle/fonts/tidepool-text-italic.woff2
content/designs/nature/tidepool/bundle/fonts/tidepool-text.woff2
content/designs/nature/desert-bloom/bundle/fonts/desert-bloom-display.woff2
content/designs/nature/desert-bloom/bundle/fonts/desert-bloom-text-italic.woff2
content/designs/nature/desert-bloom/bundle/fonts/desert-bloom-text.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-display.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-mono-bold.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-mono.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-text-bold-italic.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-text-bold.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-text-italic.woff2
content/designs/retro-and-period/arcade-cabinet/bundle/fonts/arcade-cabinet-text.woff2
content/designs/retro-and-period/art-deco/bundle/fonts/art-deco-display.woff2
content/designs/retro-and-period/art-deco/bundle/fonts/art-deco-figures.woff2
content/designs/retro-and-period/art-deco/bundle/fonts/art-deco-text-bold-italic.woff2
content/designs/retro-and-period/art-deco/bundle/fonts/art-deco-text-bold.woff2
content/designs/retro-and-period/art-deco/bundle/fonts/art-deco-text-italic.woff2
content/designs/retro-and-period/art-deco/bundle/fonts/art-deco-text.woff2
content/designs/retro-and-period/groovy/bundle/fonts/groovy-display.woff2
content/designs/retro-and-period/groovy/bundle/fonts/groovy-figures.woff2
content/designs/retro-and-period/groovy/bundle/fonts/groovy-text-bold-italic.woff2
content/designs/retro-and-period/groovy/bundle/fonts/groovy-text-bold.woff2
content/designs/retro-and-period/groovy/bundle/fonts/groovy-text-italic.woff2
content/designs/retro-and-period/groovy/bundle/fonts/groovy-text.woff2
content/designs/playful/office-party/bundle/fonts/office-party-display.woff2
content/designs/playful/office-party/bundle/fonts/office-party-text-bold-italic.woff2
content/designs/playful/office-party/bundle/fonts/office-party-text-bold.woff2
content/designs/playful/office-party/bundle/fonts/office-party-text-extrabold.woff2
content/designs/playful/office-party/bundle/fonts/office-party-text-italic.woff2
content/designs/playful/office-party/bundle/fonts/office-party-text.woff2
content/designs/playful/pet-detective/bundle/fonts/pet-detective-display.woff2
content/designs/playful/pet-detective/bundle/fonts/pet-detective-text-italic.woff2
content/designs/playful/pet-detective/bundle/fonts/pet-detective-text.woff2
content/designs/retro-and-period/dot-matrix/bundle/fonts/dot-matrix-display.woff2
content/designs/retro-and-period/dot-matrix/bundle/fonts/dot-matrix-mono.woff2
content/designs/retro-and-period/dot-matrix/bundle/fonts/dot-matrix-text-bold-italic.woff2
content/designs/retro-and-period/dot-matrix/bundle/fonts/dot-matrix-text-bold.woff2
content/designs/retro-and-period/dot-matrix/bundle/fonts/dot-matrix-text-italic.woff2
content/designs/retro-and-period/dot-matrix/bundle/fonts/dot-matrix-text.woff2
content/designs/retro-and-period/mid-century/bundle/fonts/mid-century-display.woff2
content/designs/retro-and-period/mid-century/bundle/fonts/mid-century-text-italic.woff2
content/designs/retro-and-period/mid-century/bundle/fonts/mid-century-text.woff2
content/designs/editorial-and-print/stave/bundle/fonts/stave-display.woff2
content/designs/editorial-and-print/stave/bundle/fonts/stave-text-bold.woff2
content/designs/editorial-and-print/stave/bundle/fonts/stave-text-italic.woff2
content/designs/editorial-and-print/stave/bundle/fonts/stave-text.woff2
content/designs/luxe-and-fashion/guilloche/bundle/fonts/guilloche-display.woff2
content/designs/luxe-and-fashion/guilloche/bundle/fonts/guilloche-text-bold.woff2
content/designs/luxe-and-fashion/guilloche/bundle/fonts/guilloche-text-italic.woff2
content/designs/luxe-and-fashion/guilloche/bundle/fonts/guilloche-text.woff2
content/designs/luxe-and-fashion/topstitch/bundle/fonts/topstitch-display.woff2
content/designs/luxe-and-fashion/topstitch/bundle/fonts/topstitch-text-italic.woff2
content/designs/luxe-and-fashion/topstitch/bundle/fonts/topstitch-text.woff2
content/designs/quiet-and-classic/pink-tape/bundle/fonts/pink-tape-display.woff2
content/designs/quiet-and-classic/pink-tape/bundle/fonts/pink-tape-text-italic.woff2
content/designs/quiet-and-classic/pink-tape/bundle/fonts/pink-tape-text.woff2
content/designs/tech-and-product/assay/bundle/fonts/assay-display.woff2
content/designs/tech-and-product/assay/bundle/fonts/assay-text-bold.woff2
content/designs/tech-and-product/assay/bundle/fonts/assay-text-italic.woff2
content/designs/tech-and-product/assay/bundle/fonts/assay-text.woff2
content/designs/bold-and-loud/bingo/bundle/fonts/bingo-display.woff2
content/designs/bold-and-loud/bingo/bundle/fonts/bingo-text-italic.woff2
content/designs/bold-and-loud/bingo/bundle/fonts/bingo-text.woff2
content/designs/experimental/concrete/bundle/fonts/concrete-display-black.woff2
content/designs/experimental/concrete/bundle/fonts/concrete-display-bold.woff2
content/designs/experimental/concrete/bundle/fonts/concrete-display-extrabold.woff2
content/designs/experimental/concrete/bundle/fonts/concrete-text-italic.woff2
content/designs/experimental/concrete/bundle/fonts/concrete-text.woff2
content/designs/experimental/holo-foil/bundle/fonts/holo-foil-display.woff2
content/designs/experimental/holo-foil/bundle/fonts/holo-foil-text-bold.woff2
content/designs/experimental/holo-foil/bundle/fonts/holo-foil-text-italic.woff2
content/designs/experimental/holo-foil/bundle/fonts/holo-foil-text-semibold.woff2
content/designs/experimental/holo-foil/bundle/fonts/holo-foil-text.woff2
content/designs/experimental/swiss-glitch/bundle/fonts/swiss-glitch-italic.woff2
content/designs/experimental/swiss-glitch/bundle/fonts/swiss-glitch.woff2
content/designs/experimental/variable-lab/bundle/fonts/variable-lab-display.woff2
content/designs/experimental/variable-lab/bundle/fonts/variable-lab-text-italic.woff2
content/designs/experimental/variable-lab/bundle/fonts/variable-lab-text.woff2
content/designs/warm-and-crafted/gingham/bundle/fonts/gingham-display-bold.woff2
content/designs/warm-and-crafted/gingham/bundle/fonts/gingham-text-italic.woff2
content/designs/warm-and-crafted/gingham/bundle/fonts/gingham-text.woff2
content/designs/nature/apiary/bundle/fonts/apiary-display.woff2
content/designs/nature/apiary/bundle/fonts/apiary-text-italic.woff2
content/designs/nature/apiary/bundle/fonts/apiary-text.woff2
content/designs/playful/airmail/bundle/fonts/airmail-display.woff2
content/designs/playful/airmail/bundle/fonts/airmail-text-italic.woff2
content/designs/playful/airmail/bundle/fonts/airmail-text.woff2
content/designs/retro-and-period/flash-sheet/bundle/fonts/flash-sheet-display-bold.woff2
content/designs/retro-and-period/flash-sheet/bundle/fonts/flash-sheet-text-italic.woff2
content/designs/retro-and-period/flash-sheet/bundle/fonts/flash-sheet-text.woff2
content/designs/navigation-and-motion/cut-beet/bundle/fonts/cut-beet-display.woff2
content/designs/navigation-and-motion/cut-beet/bundle/fonts/cut-beet-text-italic.woff2
content/designs/navigation-and-motion/cut-beet/bundle/fonts/cut-beet-text.woff2
content/designs/navigation-and-motion/endpaper/bundle/fonts/endpaper-display-italic.woff2
content/designs/navigation-and-motion/endpaper/bundle/fonts/endpaper-display.woff2
content/designs/navigation-and-motion/endpaper/bundle/fonts/endpaper-text-italic.woff2
content/designs/navigation-and-motion/endpaper/bundle/fonts/endpaper-text.woff2
content/designs/navigation-and-motion/lido/bundle/fonts/lido-display.woff2
content/designs/navigation-and-motion/lido/bundle/fonts/lido-text-italic.woff2
content/designs/navigation-and-motion/lido/bundle/fonts/lido-text.woff2
content/designs/navigation-and-motion/vitrine/bundle/assets/agate.webp
content/designs/navigation-and-motion/vitrine/bundle/assets/ammonite-soft.webp
content/designs/navigation-and-motion/vitrine/bundle/assets/ammonite.webp
content/designs/navigation-and-motion/vitrine/bundle/assets/dome-light.webp
content/designs/navigation-and-motion/vitrine/bundle/assets/dome-shadow.webp
content/designs/navigation-and-motion/vitrine/bundle/assets/malachite.webp
content/designs/navigation-and-motion/vitrine/bundle/assets/petrified-wood.webp
content/designs/navigation-and-motion/vitrine/bundle/fonts/vitrine-display.woff2
content/designs/navigation-and-motion/vitrine/bundle/fonts/vitrine-text-italic.woff2
content/designs/navigation-and-motion/vitrine/bundle/fonts/vitrine-text.woff2
content/designs/navigation-and-motion/plie/bundle/assets/barre.webp
content/designs/navigation-and-motion/plie/bundle/assets/class-ballet.webp
content/designs/navigation-and-motion/plie/bundle/assets/class-jazz.webp
content/designs/navigation-and-motion/plie/bundle/assets/class-swing.webp
content/designs/navigation-and-motion/plie/bundle/assets/class-tap.webp
content/designs/navigation-and-motion/plie/bundle/assets/cloth-ballet.webp
content/designs/navigation-and-motion/plie/bundle/assets/cloth-jazz.webp
content/designs/navigation-and-motion/plie/bundle/assets/cloth-swing.webp
content/designs/navigation-and-motion/plie/bundle/assets/cloth-tap.webp
content/designs/navigation-and-motion/plie/bundle/assets/silk-menu.webp
content/designs/navigation-and-motion/plie/bundle/assets/silk.webp
content/designs/navigation-and-motion/plie/bundle/fonts/plie-display.woff2
content/designs/navigation-and-motion/plie/bundle/fonts/plie-figures.woff2
content/designs/navigation-and-motion/plie/bundle/fonts/plie-text-italic.woff2
content/designs/navigation-and-motion/plie/bundle/fonts/plie-text.woff2
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-black.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-cinnamon.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-city.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-dark.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-full-city.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-light.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-raw.webp
content/designs/navigation-and-motion/first-crack/bundle/assets/bean-yellow.webp
content/designs/navigation-and-motion/first-crack/bundle/fonts/first-crack-display.woff2
content/designs/navigation-and-motion/first-crack/bundle/fonts/first-crack-text-italic.woff2
content/designs/navigation-and-motion/first-crack/bundle/fonts/first-crack-text.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/assets/cap-blue.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/cap-bone.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/cap-ink.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/cap-red.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/cap-yellow.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-blue-left.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-blue-right.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-blue.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-bone-left.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-bone-right.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-bone.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-ink-left.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-ink-right.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-ink.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-red-left.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-red-right.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-red.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-yellow-left.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-yellow-right.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/knob-yellow.webp
content/designs/navigation-and-motion/hundred-watts/bundle/assets/screw.webp
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-brackets-bold.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-brackets.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-display.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-text-bold-italic.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-text-bold.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-text-italic.woff2
content/designs/navigation-and-motion/hundred-watts/bundle/fonts/hundred-watts-text.woff2
content/designs/navigation-and-motion/squeegee/bundle/assets/doorknob.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/foam.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/fringe.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/mop.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/suds.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/tool-left.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/tool.webp
content/designs/navigation-and-motion/squeegee/bundle/assets/water.webp
content/designs/navigation-and-motion/squeegee/bundle/fonts/squeegee-display.woff2
content/designs/navigation-and-motion/squeegee/bundle/fonts/squeegee-text-bold.woff2
content/designs/navigation-and-motion/squeegee/bundle/fonts/squeegee-text-italic.woff2
content/designs/navigation-and-motion/squeegee/bundle/fonts/squeegee-text.woff2
content/designs/navigation-and-motion/seven-ply/bundle/assets/deck.webp
content/designs/navigation-and-motion/seven-ply/bundle/assets/edge.webp
content/designs/navigation-and-motion/seven-ply/bundle/assets/grain-up.webp
content/designs/navigation-and-motion/seven-ply/bundle/assets/grain.webp
content/designs/navigation-and-motion/seven-ply/bundle/assets/sheets.webp
content/designs/navigation-and-motion/seven-ply/bundle/fonts/seven-ply-display.woff2
content/designs/navigation-and-motion/seven-ply/bundle/fonts/seven-ply-text-italic.woff2
content/designs/navigation-and-motion/seven-ply/bundle/fonts/seven-ply-text-semibold-italic.woff2
content/designs/navigation-and-motion/seven-ply/bundle/fonts/seven-ply-text-semibold.woff2
content/designs/navigation-and-motion/seven-ply/bundle/fonts/seven-ply-text.woff2
content/designs/navigation-and-motion/run-out/bundle/assets/record.webp
content/designs/navigation-and-motion/run-out/bundle/assets/side.webp
content/designs/navigation-and-motion/run-out/bundle/fonts/run-out-display.woff2
content/designs/navigation-and-motion/run-out/bundle/fonts/run-out-text-bold-italic.woff2
content/designs/navigation-and-motion/run-out/bundle/fonts/run-out-text-bold.woff2
content/designs/navigation-and-motion/run-out/bundle/fonts/run-out-text-italic.woff2
content/designs/navigation-and-motion/run-out/bundle/fonts/run-out-text.woff2
docs/assets/github-app/logo.png
docs/assets/readme/comment-thread.png
content/designs/weight-and-touch/deep-button/bundle/assets/cloth-boucle.webp
content/designs/weight-and-touch/deep-button/bundle/assets/cloth-corduroy.webp
content/designs/weight-and-touch/deep-button/bundle/assets/cloth-herringbone.webp
content/designs/weight-and-touch/deep-button/bundle/assets/cloth-plain.webp
content/designs/weight-and-touch/deep-button/bundle/assets/wool-tall-lie.webp
content/designs/weight-and-touch/deep-button/bundle/assets/wool-tall.webp
content/designs/weight-and-touch/deep-button/bundle/assets/wool-wide-lie.webp
content/designs/weight-and-touch/deep-button/bundle/assets/wool-wide.webp
content/designs/weight-and-touch/deep-button/bundle/fonts/deep-button-display.woff2
content/designs/weight-and-touch/deep-button/bundle/fonts/deep-button-text-italic.woff2
content/designs/weight-and-touch/deep-button/bundle/fonts/deep-button-text.woff2
content/designs/weight-and-touch/kingpin/bundle/assets/floor.webp
content/designs/weight-and-touch/kingpin/bundle/assets/pins.webp
content/designs/weight-and-touch/kingpin/bundle/fonts/kingpin-display.woff2
content/designs/weight-and-touch/kingpin/bundle/fonts/kingpin-text-italic.woff2
content/designs/weight-and-touch/kingpin/bundle/fonts/kingpin-text.woff2
content/designs/weight-and-touch/lodestone/bundle/assets/field-tall.webp
content/designs/weight-and-touch/lodestone/bundle/assets/field.webp
content/designs/weight-and-touch/lodestone/bundle/fonts/lodestone-display.woff2
content/designs/weight-and-touch/lodestone/bundle/fonts/lodestone-text-italic.woff2
content/designs/weight-and-touch/lodestone/bundle/fonts/lodestone-text.woff2
content/designs/weight-and-touch/shear-line/bundle/assets/key.webp
content/designs/weight-and-touch/shear-line/bundle/assets/lock.webp
content/designs/weight-and-touch/shear-line/bundle/assets/pin.webp
content/designs/weight-and-touch/shear-line/bundle/fonts/shear-line-display.woff2
content/designs/weight-and-touch/shear-line/bundle/fonts/shear-line-text-bold.woff2
content/designs/weight-and-touch/shear-line/bundle/fonts/shear-line-text-italic.woff2
content/designs/weight-and-touch/shear-line/bundle/fonts/shear-line-text.woff2
content/designs/weight-and-touch/spinnaker/bundle/assets/sail.webp
content/designs/weight-and-touch/spinnaker/bundle/fonts/spinnaker-display.woff2
content/designs/weight-and-touch/spinnaker/bundle/fonts/spinnaker-text-italic.woff2
content/designs/weight-and-touch/spinnaker/bundle/fonts/spinnaker-text.woff2
content/designs/weight-and-touch/wet-edge/bundle/assets/pour.webp
content/designs/weight-and-touch/wet-edge/bundle/fonts/wet-edge-display.woff2
content/designs/weight-and-touch/wet-edge/bundle/fonts/wet-edge-text-italic.woff2
content/designs/weight-and-touch/wet-edge/bundle/fonts/wet-edge-text.woff2
docs/assets/readme/deck.png
docs/assets/readme/explainer.png
docs/assets/readme/suggestion-review.png"

ACTUAL_BINARIES="$(git ls-files | while IFS= read -r f; do
  case "$f" in *.png|*.jpg|*.jpeg|*.gif|*.webp|*.ico|*.woff|*.woff2|*.ttf|*.otf|*.pdf|*.zip) printf '%s\n' "$f" ;; esac
done | sort)"

if [ "$ACTUAL_BINARIES" != "$(printf '%s\n' "$EXPECTED_BINARIES" | sort)" ]; then
  fail "the tracked binary set changed"
  note "expected:"; printf '%s\n' "$EXPECTED_BINARIES" | while IFS= read -r l; do note "    $l"; done
  note "found:"; printf '%s\n' "$ACTUAL_BINARIES" | while IFS= read -r l; do note "    $l"; done
  note "update EXPECTED_BINARIES in this script once you have checked the new file."
fi

if [ "$failures" -eq 0 ]; then
  printf '%scheck-secrets: clean%s\n' "$GREEN" "$OFF"
  exit 0
fi

printf '%scheck-secrets: %d failure(s)%s\n' "$RED" "$failures" "$OFF"
exit 1
