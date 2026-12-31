// SPDX-License-Identifier: Apache-2.0
// "Someone shared a document with you" (SPEC §14).

import { Button, Text } from "@react-email/components";
import type { Role } from "../../lib/access";
import { Layout, textStyles } from "./Layout";

/**
 * Without this message, sharing is silent: the grantee has no idea anything
 * happened until they next open the workspace, which for a first-time recipient
 * is never — they do not have an account yet.
 *
 * It doubles as the team-membership notification. Being added to a team silently
 * grants access to every document that team holds, which is the same silence
 * this message exists to break, so it is a BRANCH of this template rather than a
 * fourth message type.
 */
export interface InviteProps {
  origin: string;
  inviterEmail: string;
  /** The document or folder title, or the team name. */
  subjectTitle: string;
  kind: "document" | "folder" | "team";
  role: Role;
  url: string;
}

/** What a role lets its holder do with `what`, as the rest of "You can now …". */
export function accessPhrase(role: Role, what: string): string {
  switch (role) {
    case "approver":
      return `edit ${what}, and accept or reject what other people suggest`;
    case "editor":
      return `edit ${what}`;
    case "suggester":
      return `read and suggest edits to ${what}`;
    default:
      return `read ${what}`;
  }
}

/**
 * Being added to a team is said as that. It opens no single thing to read, so
 * the document's words ("shared … with you", "you can now read …") named a
 * team as if it were a page, and the button went to the account screen.
 */
const teamWords = (name: string) => ({
  heading: (inviter: string) => `${inviter} added you to the ${name} team`,
  body: `You can now open everything shared with the ${name} team, and whatever is shared with it later.`,
});

export function Invite({ origin, inviterEmail, subjectTitle, kind, role, url }: InviteProps) {
  const team = kind === "team" ? teamWords(subjectTitle) : null;
  return (
    <Layout
      origin={origin}
      preview={team ? team.heading(inviterEmail) : `${inviterEmail} shared ${subjectTitle} with you`}
      footnote="You received this because someone granted you access."
      preferences={false}
    >
      <Text style={textStyles.heading}>{team ? team.heading(inviterEmail) : `${inviterEmail} shared something with you`}</Text>
      <Text style={textStyles.paragraph}>
        {team ? team.body : `You can now ${accessPhrase(role, `the ${kind} "${subjectTitle}"`)}.`}
      </Text>
      <Button href={url} style={textStyles.button}>
        {team ? "Open the team" : "Open it"}
      </Button>
      <Text style={{ ...textStyles.paragraph, marginTop: "16px", fontSize: "13px", color: "#55526b" }}>
        Sign in with the address this message was sent to. Anything shared with
        you before you had an account is waiting the moment you do.
      </Text>
    </Layout>
  );
}

/** The subject line, beside the body so the two say the same thing. */
export function inviteSubject(p: Pick<InviteProps, "inviterEmail" | "subjectTitle" | "kind">): string {
  return p.kind === "team"
    ? teamWords(p.subjectTitle).heading(p.inviterEmail)
    : `${p.inviterEmail} shared “${p.subjectTitle}” with you`;
}

/** The plain-text alternative. Built alongside so the two cannot drift. */
export function inviteText(p: InviteProps): string {
  const team = p.kind === "team" ? teamWords(p.subjectTitle) : null;
  return [
    team ? `${team.heading(p.inviterEmail)} on Bikeshed.` : `${p.inviterEmail} shared "${p.subjectTitle}" with you on Bikeshed.`,
    ``,
    team ? `${team.body} Open it here:` : `You can now ${accessPhrase(p.role, "it")}. Open it here:`,
    p.url,
    ``,
    `Sign in with the address this message was sent to.`,
  ].join("\n");
}
