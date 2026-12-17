// SPDX-License-Identifier: Apache-2.0
// The account tool: whose account a credential acts for, and what that account holds (SPEC §19).

import * as admin from "firebase-admin";
import { bucketName } from "../../config";
import { actedThrough } from "../../lib/actor";
import type { SizeBucket } from "../../lib/storage";
import { usageOf } from "../../lib/usage";
import type { ToolDefinition } from "./shared";

export const ACCOUNT_TOOLS: ToolDefinition[] = [
  {
    name: "get_account",
    description:
      "Whose account you act for here, and the credential you act through. " +
      "`usage: true` adds what that account owns: documents, templates, design systems, folders and versions, the space they take and the largest of them, " +
      "how many only your person, people they share with, anyone with the link or everyone can read, and how much they are read. " +
      "It measures every document, so ask for it only when your person wants the numbers. While `sizes.complete` is false, the measured numbers are short of the real ones: say so.",
    inputSchema: {
      type: "object",
      properties: {
        usage: { type: "boolean", description: "Also count and measure what the account owns. Default false." },
      },
    },
    async run(ctx, args) {
      const { tokenId } = ctx.caller;
      const record = tokenId ? (await ctx.db.collection("tokens").doc(tokenId).get()).data() : undefined;
      return {
        email: ctx.caller.emailLower,
        // In the words its owner sees in Account. Never its id or its hash.
        credential: {
          ...actedThrough(ctx.actor),
          createdAt: (record?.createdAt as admin.firestore.Timestamp | undefined)?.toDate?.().toISOString() ?? null,
        },
        ...(args.usage === true
          ? { usage: await usageOf(ctx.db, ctx.caller, { bucket: admin.storage().bucket(bucketName()) as unknown as SizeBucket }) }
          : {}),
      };
    },
  },
];
