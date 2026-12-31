// SPDX-License-Identifier: Apache-2.0
// Guarded version repointing and exact object ownership for operator withdrawal (SPEC §9, §17).

import { isDeepStrictEqual } from 'node:util';
import { randomUUID } from 'node:crypto';
import { FieldValue } from './firebase.mjs';
import { freshReceiptId, readReceipt, recordReceipt, clearReceipt } from './transaction-receipts.mjs';
import { isStoredLayout, onlyNamedBy, WITHDRAWING_HOLD_MS } from './stored.mjs';

/**
 * The prefix a version owns, or null for a version whose files are stored once
 * per document (SPEC §4): it owns no prefix, and what withdrawing it deletes is
 * the stored files no other version names (`onlyNamedBy`).
 */
export function withdrawalPrefix(docId, versionId, record) {
  if (!/^[a-zA-Z0-9_-]+$/.test(docId) || !/^(v[0-9]+|draft)$/.test(versionId)) throw new Error('invalid withdrawal prefix');
  if (versionId !== 'draft' && isStoredLayout(record)) return null;
  const prefix = record?.storagePrefix ?? `docs/${docId}/${versionId}`;
  const legacy = `docs/${docId}/${versionId}`;
  const bundle = `docs/${docId}/bundles/`;
  if (typeof prefix !== 'string' || (prefix !== legacy && !(prefix.startsWith(bundle) && /^[a-zA-Z0-9_-]+$/.test(prefix.slice(bundle.length)))) ) {
    throw new Error('invalid withdrawal storage prefix');
  }
  return `${prefix}/`;
}

export async function repointWithdrawal(db, docRef, plan, deleteField = () => FieldValue.delete()) {
  const liveEpoch = randomUUID();
  const receipt = freshReceiptId();
  const result = await db.runTransaction(async (tx) => {
    const fresh = await tx.get(docRef);
    if (!fresh.exists) throw new Error('the document disappeared mid-run');
    const data = fresh.data();
    // A later publication may replace the head and epoch before native retry.
    // The bounded operation receipt still proves this retirement completed.
    const committed = readReceipt(fresh, receipt);
    if (committed.found) return committed.result;
    const retiredEpoch = data.liveEpoch ?? 'initial';
    if (typeof retiredEpoch !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(retiredEpoch)) throw new Error('invalid live editing epoch');
    if (data.currentVersion !== plan.currentVersion) throw new Error('currentVersion changed mid-run; aborted without deleting anything');
    if (!isDeepStrictEqual(data.draft ?? null, plan.draft ?? null)) throw new Error('draft changed mid-run; aborted without deleting anything');
    const doomed = await tx.get(docRef.collection('versions').doc(plan.doomed));
    const repoint = await tx.get(docRef.collection('versions').doc(plan.repoint));
    if (!doomed.exists || !repoint.exists) throw new Error('a version disappeared mid-run; aborted without deleting anything');
    const prefix = withdrawalPrefix(docRef.id, plan.doomed, doomed.data());
    if (prefix !== withdrawalPrefix(docRef.id, plan.doomed, plan.version) || doomed.data().attempt !== plan.version?.attempt) {
      throw new Error('version bytes changed mid-run; aborted without deleting anything');
    }
    const draftPrefix = plan.draft ? withdrawalPrefix(docRef.id, 'draft', plan.draft) : null;
    const versions = await tx.get(docRef.collection('versions'));
    for (const version of versions.docs) {
      if (version.id === plan.doomed) continue;
      const retained = withdrawalPrefix(docRef.id, version.id, version.data());
      if (retained !== null && (retained === prefix || retained === draftPrefix)) throw new Error('withdrawal bytes are still referenced by another version');
    }
    // Read here, with every other version, so a version published before this
    // transaction keeps every file it names; the mark stops one published
    // after it from reusing a file about to be deleted (SPEC §4).
    const others = versions.docs.filter((v) => v.id !== plan.doomed).map((v) => ({ id: v.id, record: v.data() }));
    const { deletes } = onlyNamedBy(docRef.id, doomed.data(), others);
    const blobs = deletes.map((f) => f.key);
    const publicRef = db.collection('public').doc(docRef.id);
    const projection = await tx.get(publicRef);
    if (data.visibility === 'public' && !projection.exists) throw new Error('public projection is missing; repair it before withdrawing');
    const version = repoint.data();
    const update = { currentVersion: plan.repoint, liveEpoch, updatedAt: version.publishedAt ?? null };
    if (plan.draft) update.draft = deleteField();
    if (data.thumb?.versionId === plan.doomed) update.thumb = deleteField();
    // A team's scripts were turned on for the version being withdrawn, not for
    // the older one that becomes current here (SPEC §6c, ADR 0066).
    if (data.trustedTeams !== undefined) update.trustedTeams = deleteField();
    if (!plan.keepStats) {
      update['stats.commits'] = Math.max(0, Number(data.stats?.commits ?? 0) - 1);
      // "Last edited" names the version that is current again. It used to be
      // cleared when the count reached 0, which stood for "back to v1" only
      // while a document's first version went uncounted.
      update['stats.lastEditedAt'] = version.publishedAt ?? deleteField();
      update['stats.lastEditedByEmail'] = typeof version.publishedByEmail === 'string' ? version.publishedByEmail : deleteField();
    }
    if (deletes.length > 0) update.withdrawing = { hashes: deletes.map((f) => f.sha256), until: Date.now() + WITHDRAWING_HOLD_MS };
    const result = { retiredEpoch, draftPrefix, blobs };
    recordReceipt(tx, docRef, fresh, receipt, result);
    tx.update(docRef, update);
    if (data.visibility === 'public') {
      tx.update(publicRef, {
        currentVersion: plan.repoint, liveEpoch, entry: version.entry ?? 'index.html', format: version.format === 'markdown' ? 'markdown' : 'html',
        sourceEntry: typeof version.sourceEntry === 'string' ? version.sourceEntry : null,
        fileCount: Number.isSafeInteger(version.fileCount) && version.fileCount > 0 ? version.fileCount : 1,
        publishedAt: version.publishedAt ?? null,
      });
    } else if (projection.exists) tx.delete(publicRef);
    return result;
  });
  await clearReceipt(docRef, receipt);
  return result;
}
