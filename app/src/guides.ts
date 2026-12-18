// SPDX-License-Identifier: Apache-2.0
// The public guides the app links to: one list of addresses and link texts, each opening on the section that answers the question at hand (SPEC §2).

/**
 * A guide is an ordinary document published from `content/<id>`, so a section
 * renamed there would leave a link here landing at the top of the page.
 * `guides.test.ts` reads the guides and fails when one of these is missing.
 */
export const GUIDES = {
  sharing: { to: "/d/docs-sharing#who", label: "How sharing works" },
  teams: { to: "/d/docs-sharing#teams", label: "How teams work" },
  trash: { to: "/d/docs-sharing#trash", label: "How the Trash works" },
  upload: { to: "/d/docs-publish#limits", label: "What you can upload" },
  uploadVersion: { to: "/d/docs-publish#update", label: "What an upload replaces" },
  connect: { to: "/d/docs-agents#connect", label: "Steps for each app" },
  templates: { to: "/d/docs-templates", label: "How templates work" },
  designs: { to: "/d/docs-design-systems", label: "How design systems work" },
  github: { to: "/d/docs-github", label: "How GitHub sync works" },
} as const;

export type GuideName = keyof typeof GUIDES;
