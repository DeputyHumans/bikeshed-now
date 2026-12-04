# Capacity and load: what the production deployment carries comfortably

Snapshot of 2026-12-03, at release 0.49.0 (981fab87). This is an estimate for later elaboration, not a measurement: nothing has ever been load-tested against production, and the end-to-end suite refuses a production target. Every number says where it comes from: the code (cited by path and line), a dated production measurement, a published platform limit (Appendix A), or an assumption about usage (§3). Later work goes in a new dated file that links back here.

## Executive summary

**The verdict.** The deployment comfortably carries one organisation of about **500–1,000 daily active users** when most documents are shared with everyone, and about **5,000–10,000** when documents are shared within teams of up to about 50. Request rate is not the constraint. At 1,000 DAU the peak is about 5 function requests a second, against roughly 1,000 or more a second that the busiest service can serve. The constraint is how three features write and broadcast data. Each one bites at a number of people *in one place*, such as one document, one folder or one shared workspace, not at a deployment-wide total. So the first thing to break is a moment of concentration, such as an all-hands document, rather than average load.

**Six things to know**

1. **The busiest document breaks before the deployment does.** Every open tab rewrites its document's main record once a minute, and that record is pushed to every member watching the document or their document list. Past about 50 members reading one document at once, the record takes more than one write a second. Autosave on that document then starts losing races, and delivery cost grows with the square of the audience. An all-hands document at a 1,000-person company gets there.
2. **A large sharing change can stop halfway, and a revocation then fails open.** Changing access on a folder or a team updates its documents one at a time, inside a request that is cut off at 60 seconds, with no checkpoint. Past a few hundred documents the change stops partway. Documents not yet reached keep their old access, so a person who was removed keeps reading them. This depends on folder size, not on users, so it may be reachable today. The architecture overview, ADR 0006 and `CLAUDE.md` describe this fan-out as batched and fine to about 10,000 documents; the code does not support that.
3. **Under broad sharing, cost grows with the square of DAU.** The once-a-minute reading updates cost about $5 a month in Firestore reads at 300 DAU, $50 at 1,000, $450 at 3,000 and $5,000 at 10,000. With team-sized sharing the same traffic grows in step with DAU: about $15 a month at 10,000.
4. **Live presence is the second per-document limit.** Every presence update goes to every peer in the document. A 100-person live session costs about $9 an hour in Realtime Database download; a 300-person one about $80.
5. **Compute, sign-in and storage are far from their limits.** At 10,000 DAU the function tier runs at under a tenth of its estimated capacity. The first deployment-wide hard limits are at about 30,000 DAU (Realtime Database writes) and about 300,000 DAU (a Firestore indexing limit).
6. **Two unknowns could set a lower ceiling than anything above.**
   - **Email:** if production sends on Resend's free tier, 100 emails a day is the first limit a few hundred active people reach.
   - **Cost under abuse:** sign-up is open to any verified address, with no rate limiter and no App Check, and nothing records whether a budget alert is set. The bill has no bound by design.

**Numbers at a glance**

| Measure | Comfortable | Strained or failing | Detail |
|---|---|---|---|
| DAU, documents shared within teams of up to ~50 | 5,000–10,000 | ~30,000: presence writes for the whole deployment | §4.4 |
| DAU, most documents shared with everyone | 500–1,000 | 3,000+: ~$450+ a month in heartbeat reads, busiest documents saturated | §4.2 |
| Function requests a second at peak (demand) | ~5 at 1,000 DAU; ~30–70 at 10,000 | — | §3 |
| Function requests a second (capacity of the busiest service) | ~1,000–3,500 | a burst past 80 in flight per warm instance starts cold (1.3–3.6 s) | §4.1 |
| Members reading one document at once | ≤ ~50 | 60–300: over 1 write a second on one record; autosave retries | §4.2 |
| Signed-in people live in one document | ≤ ~50 (~$2 an hour) | 100: ~$9 an hour; 300: ~$80 an hour | §4.4 |
| Documents under one folder or team access change | ≤ ~150 | ~200–600 and up: cut at 60 s, and a revocation fails open | §4.3 |
| Documents one person can see | ≤ ~1,000–2,000 | several thousand: slow list, and every load reads them all | §4.2 |
| Standing monthly cost (three warm services) | ~$24 | — | §6 |

**What breaks first, in order**

| # | Trigger | What people see | Grows with |
|---|---|---|---|
| 1 | An access change over a folder or team holding more than a few hundred documents | The change errors; part of the tree keeps its old access | folder size, not DAU |
| 2 | More than ~50 members in one document at once | Autosave reports "Other edits are still arriving"; updates slow down | the audience of one document |
| 3 | A live session of 100 or more signed-in people in one document | Nothing visible; Realtime Database download billed by the hour | the square of the session size |
| 4 | Broad sharing past ~1,000–3,000 DAU | Nothing visible; Firestore reads billed by the month | the square of DAU |
| 5 | One person who can see thousands of documents | A slow workspace and explorer | that person's document count |
| 6 | ~3,000 signed-in people active at once | Presence writes throttled across every document | DAU (~30,000) |

**Recommended next steps, cheapest first**

1. **Find out whether finding 2 is already reachable.** Count documents per folder subtree and per team grant (read-only). If any count exceeds ~150, decide on a fix before the next large revocation.
2. **Close the unknowns.** This is read-only and takes under an hour with an operator signed in. Read:
   - live Cloud Run maximum instances and concurrency;
   - the Resend plan;
   - whether a budget alert exists;
   - real DAU;
   - Firestore reads per day.
3. **Measure the fan-out per document** on a kept test stack, to replace the estimate in §4.3.
4. **Decide whether to move reading statistics off the document record.** It is the largest single gain in both headroom and cost (§8).
5. **Correct the documentation** that describes the fan-out as batched (§4.3).

**Confidence**

| Claim | Basis | Confidence |
|---|---|---|
| Which mechanisms limit capacity, and their order | Read and verified in code | High |
| Per-document thresholds (~50 readers, ~150 documents) | Published platform limits and estimated round-trip times | Medium |
| DAU ranges and request rates | Assumed engagement (§3); they move in step with reading minutes | Low to medium |
| Dollar figures | List prices × assumed engagement | Low: within about 3× either way |

## 1. Scope, definitions and method

**The question.** How much load, in people and requests, the production deployment carries before it stops being comfortable.

**Comfortable** means all four of these hold:

| Test | Threshold |
|---|---|
| No errors | No request errors, save errors or timeouts caused by load |
| Fast opens | Each service on the open path answers at its warm time, 0.2–0.4 s |
| Correct | Saves land, and an access change reaches every document it covers |
| Affordable | Variable cost stays in tens of dollars a month |

**Terms used:**
- **DAU** is a person who opens at least one document in a day.
- **Requests a second (QPS)** counts the function requests Hosting forwards. The browser's Firestore and Realtime Database traffic goes direct and is counted separately (§4.2, §4.4).

**Method:**
- Runtime configuration from `functions/src/endpoints/runtime.ts`, `firebase.json` and the endpoint modules.
- Data paths traced through `app/src/` and `functions/src/`, each cited in Appendix B.
- Production measurements already on record: ADR 0011, ADR 0018, ADR 0034, and operator checks on 2026-10-28 and 2026-11-18.
- Published limits for Firestore, the Realtime Database, Firebase Auth, Cloud Run and Hosting (Appendix A).

**What was not done:**
- No load test.
- Live Cloud Run settings were not read, because the operator's cloud sign-in had expired on 2026-12-02. The source sets no maximum, so the live value is the only authority.
- No usage counts: accounts, DAU, documents, the largest folder, the largest team, or reads a day.

## 2. The deployment as configured

**Shape.**
- Everything runs in one region, us-central1: the functions, Firestore, the Realtime Database and both buckets. Hosting's CDN is the only global layer.
- There are 39 functions: 32 HTTPS, 5 Firestore triggers and 2 scheduled.

| Setting | Value | Source |
|---|---|---|
| CPU, memory, concurrency | 1 vCPU, 256 MiB, 80 requests per instance, unless overridden | platform defaults; ADR 0011, ADR 0018 |
| Memory overrides | `mcp` and `docMarkdown` 1 GiB; `moveAccount` 512 MiB | `functions/src/endpoints/runtime.ts:82`, `functions/src/endpoints/triggers.ts:161` |
| Warm instances | one each on `docShell`, `session` and `contentProxy` | `functions/src/endpoints/runtime.ts:63`, ADR 0018 |
| Maximum instances | Not set in code. 12 on every live service when observed on 2026-10-28; unverified since | `functions/src/endpoints/runtime.ts:25` (`preserveExternalChanges`) |
| Timeouts | 60 s by default. 300 s for publish and download; 540 s for the scheduled jobs and the account move; 10 s for `health` | `functions/src/endpoints/runtime.ts:55-70`, endpoint modules |
| Hosting | cuts any function response at 60 s | ADR 0037 |
| Body limits | 32 MiB per request (Cloud Run); 25 MB per bundle; 200 MB per media file, sent straight to Storage | `functions/src/config.ts` |

**Measured latency:**
- Cold `docShell` 3.6 s and cold `contentProxy` 3.0 s; both 0.2–0.3 s warm (2026-10-27, ADR 0018).
- With the warm floor in place: 0.16–0.41 s after an idle spell, and 1.3–2.5 s for the first request after each deploy (2026-10-28).

**Measured memory.** On 2026-11-18, during a 28-second over-budget probe:
- Markdown readings peaked at p99 225 MiB of 1 GiB on `docMarkdown` and 184 MiB on `mcp`.
- The same instance answered other reads in 0.27–0.42 s meanwhile.

**Availability.** The target is 99.9% per region over 30 days (`docs/operations/monitoring.md`). The two recent incidents, on 2026-11-11 and 2026-11-30, were Hosting failing to reach Cloud Run. Neither was caused by load.

## 3. Load model

**Assumptions.** Replace them with real usage when it is known.

| Assumption | Value | If it is wrong |
|---|---|---|
| Reading time per DAU | 20 minutes a day | Concurrency, request rate and heartbeat cost move in step with it |
| Working window | 8 hours a day, 22 days a month | — |
| Average concurrency | ~4% of DAU (20 of 480 minutes) | — |
| Peak concurrency | ~10% of DAU | — |
| Share of DAU with a tab listening to their document list | ~40% during working hours, since hidden tabs keep listening | Broad-sharing cost moves in step with it |
| Document opens | one every 3–5 minutes while reading | — |
| Function requests per open | 5–10: shell, session, content and the page's other files | Decks with many images ask for more; repeat files are cached |
| Presence writes per active person | ~0.3 a second on average, ~0.5 in a live session | The throttles allow up to 2 a second while scrolling and 5 while selecting |
| Presence record size | ~0.5 KB | — |

**Traffic per concurrent reader**

| Source | Rate | Lands on |
|---|---|---|
| Reading heartbeat | one every 60 s, plus one at open and one when the tab hides | `recordView`: one Firestore transaction writing three records |
| Document opens | 5–10 requests every 3–5 minutes | `docShell`, `session`, `contentProxy` |
| Total function requests | ~0.03–0.07 a second | — |
| Per DAU per day | ~40–90 requests | — |

**Formulas used in the rest of this document**

| Quantity | Formula |
|---|---|
| Peak function requests a second | DAU × 10% × 0.03–0.07 |
| Writes a second on one document's record | concurrent readers of it ÷ 60 |
| Heartbeat deliveries a second | for each document: concurrent readers ÷ 60 × members listening to it, summed over documents |
| Presence deliveries a second in one document | people² × presence writes per person a second |
| Duration of an access change | documents covered × time per document, cut at 60 s |

## 4. Capacity by layer

### 4.1 Functions and Hosting

**Capacity.**
- A 1-vCPU Node instance doing a session check, two or three Firestore reads and a streamed Storage read serves roughly 100–300 requests a second. That is an estimate; it has not been measured.
- At 12 instances that gives ~1,000–3,500 a second per service, or 960 requests in flight.
- Each function is its own service, so services do not share those limits. A regional Cloud Run quota might cap them together; its value is unknown.

**Demand.** ~5 requests a second at 1,000 DAU and ~30–70 at 10,000 (§3). The function tier is not the binding limit at any DAU in this document.

**Cold starts.**
- One warm instance per open-path service covers steady load.
- A burst past 80 requests in flight, every deploy, and every replaced instance start cold, at 1.3–3.6 s.
- `unlockDoc`, `mcp` and `docMarkdown` are never warm.

**Per service:**
- **`contentProxy`** serves every file of a page as a separate request, per reader (`functions/src/endpoints/content.ts:328-414`).
  - Public files are CDN-cached for up to 300 s.
  - Members' images, CSS and fonts are cached by the browser for up to an hour, and thumbnails for a day.
- **`docShell`** fetches the app shell from the public origin on every call, revalidated by ETag, and reads the first 256 KiB of the entry page (`functions/src/endpoints/discovery.ts:283-425`).
  - A readable public document's shell is CDN-cached for up to 300 s.
  - Private documents are `no-store`.
- **`mcp` and `docMarkdown`** convert a page to Markdown in a worker, one conversion per instance at a time.
  - A conversion takes up to 40 s across the budget ladder (`functions/src/lib/markdown/budget.ts:47-51`, ADR 0034). A kept reading answers in ~0.3 s.
  - Many agents reading many new versions at once queue behind each other. Nothing else queues this way.
- **Publishing** holds up to 25 MB in memory and hashes every file. Staged media are streamed and hashed one by one, up to 20 files of 200 MB. Publishing is rare and bounded.

**Media.** Large media never pass through a function (ADR 0038), and video and audio are answered with signed-link redirects (ADR 0037). Media size does not load the function tier.

### 4.2 Firestore

**The heartbeat writes the main document record.**
- **The beat.** Every visible tab posts one at open, then every 60 s, and again when the tab is hidden or closed (`app/src/stats.ts:24,195-211`).
- **What it writes.** Each beat is one transaction that writes three records (`functions/src/endpoints/reading.ts:157-235`):
  - the session record;
  - the reader's record;
  - `stats` on `docs/{docId}` itself.
- **It is a real change.** For an active reader, `stats.totalMs` and `stats.lastViewedAt` change on every beat.
- **Agents count too.** Each `get_document` at offset 0 increments `stats.apiReads` on the same record, in a transaction (`functions/src/mcp/tools/shared.ts:396-426`). Fifty agents polling one document once a minute add 0.8 writes a second to it.
- **Who receives the record:**
  - `watchDoc` (`app/src/firestore.ts:185-195`) delivers it to every member with the document open;
  - `listMyDocs` (`app/src/firestore.ts:80-96`) delivers it to every member whose workspace list or explorer is open.
- **Public documents.** Signed-out readers are refused the listener (`firestore.rules:169`), so they add writes but no deliveries.

| Members reading one document at once | Writes a second on its record | Effect |
|---|---|---|
| 30 | 0.5 | none |
| 60 | 1 | at Firestore's long-standing guidance for one document |
| 300 | 5 | contention; autosave retries often; delivery cost becomes noticeable |
| 600 | 10 | autosave may give up after its 10 s of retries |

**How autosave loses.**
- Autosave writes the same record with a precondition on its last update time (`functions/src/lib/draft.ts:312-360`).
- It retries refusals for up to 10 s, then reports "Other edits are still arriving".
- Every beat that lands between its read and its write costs it a retry.
- The read-to-write window is unmeasured, so the 600-reader row is an estimate.

**Firestore's own guidance.** Its current documentation gives no fixed write limit per document. It warns of contention, latency and errors under sustained high rates to one document. Whether the beat transactions themselves fail under contention is unmeasured; they are best-effort.

**Delivery cost**

| Sharing shape | Heartbeat reads a second | Per month |
|---|---|---|
| Everyone is a member of everything | ≈ 0.00027 × DAU² | 300 DAU ~$5 · 1,000 ~$50 · 3,000 ~$450 · 10,000 ~$5,000 |
| Teams of 30 | ≈ 0.008 × DAU | 10,000 DAU ~$15 |
| Upper bound: 20% reading at any moment, everyone listening all day, 10-hour days | ≈ 0.0033 × DAU² | 1,000 DAU ~$800 · 3,000 ~$7,000 |

**The workspace list has no limit** (`app/src/firestore.ts:80-96`; the spec says the list is fetched whole).
- Each mount reads every document the person can see, each record carrying its eight email arrays.
- There is no persistent cache (`app/src/firebase.ts:20`).
- The viewer subscribes to the folder and team lists again on each document open, and with the explorer open to the document list too (`app/src/pages/DocViewer.tsx:815-823`).
- **Open question; measure first.** This snapshot did not measure whether a fresh subscription is billed as a full read; that depends on SDK cache behaviour. If it is, a person who can see 1,000 documents and opens five a day costs ~5,000 reads a day from this alone. That would be the largest Firestore read cost at any DAU.

**One open document page holds these listeners:**
- `watchDoc`;
- the annotations list;
- one comments listener per visible thread (`app/src/annotation/Sidebar.tsx:203`);
- the folder and team lists;
- personal trust;
- with the explorer open, also `listMyDocs` and the reading list.

`listVersions` reads every version once per open and again on each publish (`app/src/firestore.ts:203-210`). A new comment re-reads only its own thread's listener, so that path is well isolated.

**Smaller writes per request.**
- Every token-authenticated request stamps `lastUsedAt` on two token records, best-effort (`functions/src/lib/tokens.ts:278-290`). One agent making parallel calls exceeds one write a second on its token record; failures are swallowed.
- `stats.uses` on a built-in template and `stats.forks` on a forked document are counters on single records.
- `views/{sessionId}` gains one record per reading session, and nothing ever deletes them.

**The Firestore limit for the whole deployment.**
- Each active reader writes `stats.lastViewedAt`, a timestamp, on the `docs` collection once a minute.
- Every field has single-field indexing on, because `firestore.indexes.json` has no field overrides.
- Firestore limits writes to a collection whose indexed field has sequential values to about 500 a second.
- That is about 30,000 concurrent readers, or ~300,000 DAU. Not a practical limit.

**Record size.** Every document and folder carries eight indexed email arrays. On one item these approach Firestore's 40,000 index entries per record at roughly 10,000 members. Not a practical limit for a workspace tool.

### 4.3 Access fan-out

**Path.** Each of these calls `recomputeSubtree` or `refanTeam` (`functions/src/lib/folders.ts:505-526`, `:592-608`), from request handlers in `functions/src/endpoints/workspace.ts` and `functions/src/endpoints/account.ts` and from the matching MCP tools:
- changing a folder's access or visibility, or moving it;
- changing a team's members, or deleting the team;
- trashing or restoring a folder.

**Work per document.** `persistDocMembership` (`functions/src/lib/folders.ts:535-581`) does four things in turn:
1. runs a transaction reading the document, its folder and its teams;
2. reads the document again;
3. updates the presence mirror with a Realtime Database transaction (`functions/src/lib/presence.ts:87-129`);
4. updates the public projection in another transaction.

That is roughly 8–12 round trips, about 100–300 ms in-region. This is an estimate.

**It runs one document at a time.** The loop awaits each document before starting the next. Nothing is batched or run in parallel.

**It runs inside 60 s.**
- These handlers keep the default 60 s timeout, and Hosting also cuts at 60 s.
- Only the account move runs as a trigger, with 540 s and retries.

**There is no checkpoint.** When the request is cut, the remaining documents keep their old access.
- After a grant, new members are missing some documents. This fails closed.
- After a revocation, the removed person keeps access to those documents. This fails open.
- Trashing a folder can be completed by asking again. An access change cannot.

**Threshold.**
- At the estimated time per document, the cut comes at about 200–600 documents per change. Up to ~150 is comfortable.
- A team change first runs eight unbounded queries in `findGrantsForTeam`, then the same loop per document.

**Documentation drift.** `docs/architecture/overview.md:35`, ADR 0006 and `CLAUDE.md` ("bounded and batched") describe a batched fan-out that is fine to about 10,000 documents. The code is neither batched nor resumable.

### 4.4 Realtime Database

**Presence.**
- Signed-in members in a document write their session record whenever any of these changes (`app/src/presence.ts:33-34,175-206`):
  - focus, throttled to once per 200 ms;
  - viewport, throttled to once per 500 ms;
  - slide, mode, or whom they follow.
- `watchPeers` listens to the document's whole `peers` node (`app/src/presence.ts:295-331`), so every write reaches every peer.

| People live in one document | Deliveries a second (0.5 writes each) | Download | Cost |
|---|---|---|---|
| 50 | ~1,250 | ~2 GB an hour | ~$2 an hour |
| 100 | ~5,000 | ~9 GB an hour | ~$9 an hour |
| 200 | ~20,000 | ~36 GB an hour | ~$35 an hour |
| 300 | ~45,000 | ~80 GB an hour | ~$80 an hour |

**Collaborative editing.**
- Each editor pushes one log entry per round trip.
- Every editor compacts on its own after 64 entries, by writing the document's full state, up to 2 MiB (`app/src/crdt/log.ts:77`, `app/src/crdt/rtdb.ts`).
- With K editors the compactions coincide, so each round costs about K² full-state downloads.
- This is unmeasured, and matters only with many simultaneous editors on a large document.

**Instance limits.**
- There is one database for the whole deployment.
- Its soft limits are 1,000 writes a second and 200,000 simultaneous connections.
- At ~0.3 presence writes a second per active person, writes reach the limit at ~3,000 people active at once, about 30,000 DAU.

### 4.5 Sign-in and Auth

**Every member request checks with Auth.**
- A cookie request calls `verifySessionCookie` with revocation checking on (`functions/src/lib/auth.ts:115`): one account lookup each.
- A token request reads the token record and calls `getUser` (`functions/src/lib/tokens.ts`).

**Quota.** 500,000 lookups a minute per project, about 8,000 a second, so this is not a limit. It does add one uncached network round trip to every member request.

### 4.6 Storage and media

**What keeps bytes off the function tier** (ADRs 0036–0038):
- uploads go straight to Storage through resumable sessions;
- video and audio are served through signed links that live ten minutes;
- a download over 25 MB is a zip built once.

**Limits.** Storage throughput is not a practical limit. Cost is per GB stored and per GB served.

### 4.7 Email

**What is sent.** Four message types: invitation, verification code, new comment, and Trash-deletion code (`docs/architecture/spec.md:1055`).

**Existing caps:**
- comment email: one per recipient per document per 30 minutes;
- verification codes: five per address a day.

**Unknown plan.** Neither the repository nor the deployment notes record which Resend plan production uses. On the free tier (100 a day, 3,000 a month), a few hundred active people commenting and inviting reach the daily cap first, and further sends are refused. **Check the plan.**

### 4.8 Abuse and cost exposure

**Open by decision:**
- Sign-up is open to any verified address (`config/access-policy.json`, where `allowedEmailDomains` is empty).
- There is no rate limiter and no App Check (`docs/architecture/overview.md:86`). The stated cost defence is CDN caching of public content.

**What a script could repeat without limit:**
- open reading sessions, each of which adds a `views` record forever;
- call functions;
- hold presence connections.

**Exposure.** Each of those is cheap per call, so the risk is a bill rather than an outage. Only a budget alert bounds it. `scripts/setup.mjs` makes setting one a numbered step, but nothing records whether production has one, or its amount.

**Quotas that do exist:**
- 300 address checks per account a day;
- 200 MB per upload session;
- the limits on verification and Trash codes.

## 5. Scenarios

| Scenario | What happens | Verdict |
|---|---|---|
| A 10-person team, daily use | Under 1 request a second; a few writes a minute per document | Comfortable by two orders of magnitude |
| A 100-person company with team folders | ~0.5 requests a second at peak; heartbeat reads under $1 a month | Comfortable |
| A 1,000-person company, most documents shared with everyone | ~5 requests a second at peak; ~$50 a month in heartbeat reads | Comfortable on average |
| That company's weekly all-hands document, with 200 people in it during the meeting | ~3 writes a second on one record; ~$35 an hour in presence if everyone is signed in and scrolling | Strained during the meeting: anyone editing it sees autosave retries |
| A widely shared public document: 5,000 readers in an hour, ~250 at once | ~4 writes a second on one record; shell and files come from the CDN for up to 300 s | Reading is fine; editing it during the spike is degraded; statistics may undercount |
| 50 agents each polling one document every minute | ~0.8 requests a second on `mcp`; 0.8 writes a second on that document from `apiReads` | Fine on its own; adds to the same record as human readers |
| Revoking someone's access to a 500-document folder | ~50–150 s of one-at-a-time work in a 60 s request | Fails partway; the person keeps access to the rest |
| 10,000 DAU across teams of 30 | ~30–70 requests a second at peak; ~$15 a month in heartbeat reads | Comfortable, provided no single folder, document or session is large |

## 6. Cost model

**Rates used**

| Item | Rate | Source |
|---|---|---|
| Warm floor | ~$24 a month for three instances | ADR 0018 |
| Firestore reads / writes | ~$0.03 / ~$0.09 per 100,000 in us-central1 | list price; confirm on the pricing page |
| Realtime Database download | ~$1 per GB | list price |
| Cloud Run | per request, plus CPU and memory time while serving | list price |

**Rough monthly variable cost at 10,000 DAU across teams of 30**

| Item | Estimate |
|---|---|
| Function requests, ~9–20 million | tens of dollars |
| Heartbeat writes: 3 records × 20 beats × 10,000 DAU × 22 days ≈ 13 million | ~$12 |
| Heartbeat deliveries | ~$15 |
| Fresh workspace-list subscriptions | unknown (§4.2); possibly the largest item |
| Presence | depends on the size of live sessions |

## 7. Unknowns and how to close them

| Unknown | Why it matters | How to find out | Effort |
|---|---|---|---|
| Live maximum instances and concurrency per service | Sets function capacity | List the Cloud Run services with an operator signed in | minutes |
| Regional Cloud Run quota | Could cap all instances together below 12 per service | The quotas page in the cloud console | minutes |
| The largest folder subtree and team grant, in documents | Decides whether the fail-open revocation is reachable today | A read-only Firestore count with operator credentials | under an hour |
| Real DAU, accounts and documents | Places the deployment on the tables above | Firestore counts, and `views` records by day | under an hour |
| Firestore reads per day, and how many come from fresh list subscriptions | Calibrates §4.2 and §6 | The usage dashboard, plus one measured session in a test browser | an hour |
| The Resend plan | Could be the first DAU limit | The Resend dashboard | minutes |
| A budget alert | Bounds cost under abuse | The billing console | minutes |
| Fan-out time per document | Replaces the 100–300 ms estimate | Time a share over 50, 200 and 500 documents on a kept test stack. The emulator is faster than production, so treat the result as a lower bound | an hour |
| Autosave's read-to-write window, and whether beats fail under contention | Sharpens the per-document threshold | An instrumented run with many synthetic readers on a test project | half a day |

## 8. Options to raise the ceiling

Each option needs a decision first, and the first two also need an ADR. None is proposed for immediate work.

| Option | Fixes | Size | Notes |
|---|---|---|---|
| Move reading statistics off `docs/{docId}`, to a record of their own or to sharded counters | The per-document write limit, and the delivery cost that grows with the square of DAU | Medium | The workspace's "Last read by anyone" sort reads `stats.lastViewedAt`; it would read the new record, or a coarser copy kept on the document |
| Make the access fan-out resumable (a trigger with a checkpoint and the 540 s timeout), or parallel in bounded batches | The fail-open revocation | Medium | Then correct the overview, ADR 0006 and `CLAUDE.md` |
| Bound the workspace list, or turn on persistent cache | Large workspaces, and possibly the largest read cost | Small to medium | Answer the open question in §4.2 first |
| Thin presence in large sessions, for example by lowering the throttles past a number of peers | Presence cost in big live sessions | Small | — |
| Set maximum instances in code and pin them in `functions/test/wiring.test.js` | Makes the function ceiling visible and reviewable | Small | `preserveExternalChanges` hides it today |

## Appendix A. Platform limits used

| Platform | Limit | Value |
|---|---|---|
| Firestore | Sustained writes to one document | ~1 a second by long-standing guidance; current docs give no fixed number |
| Firestore | Writes to a collection with sequential values in an indexed field | ~500 a second |
| Firestore | Index entries per document | 40,000 |
| Firestore | Document size | 1 MiB |
| Realtime Database | Writes a second per instance | ~1,000 (soft) |
| Realtime Database | Simultaneous connections per instance | 200,000 |
| Firebase Auth | Account lookups (`GetAccountInfo`) | 500,000 a minute per project |
| Cloud Run | Request body | 32 MiB |
| Cloud Run | Concurrency per instance | 80 here, the default |
| Firebase Hosting | Function response | cut at 60 s |
| Resend, free tier | Emails | 100 a day, 3,000 a month |

## Appendix B. Evidence index

| Claim | Where |
|---|---|
| Heartbeat interval and triggers | `app/src/stats.ts:24,195-211` |
| The heartbeat writes `docs/{docId}` | `functions/src/endpoints/reading.ts:157-235` |
| Agent reads increment the same record | `functions/src/mcp/tools/shared.ts:396-426` |
| Document and workspace listeners | `app/src/firestore.ts:80-96`, `:185-195` |
| Non-members are refused the document listener | `firestore.rules:169` |
| Autosave's precondition and 10 s of retries | `functions/src/lib/draft.ts:312-360` |
| The fan-out loop and the work per document | `functions/src/lib/folders.ts:505-526`, `:535-581` |
| Default timeouts, warm set, memory | `functions/src/endpoints/runtime.ts:55-82` |
| Scaling left to the live service | `functions/src/endpoints/runtime.ts:25`, ADR 0018 |
| Session check per request | `functions/src/lib/auth.ts:115` |
| Token stamp per request | `functions/src/lib/tokens.ts:278-290` |
| Presence throttles and broadcast | `app/src/presence.ts:33-34`, `:295-331` |
| Edit-log compaction | `app/src/crdt/log.ts:77` |
| Reading budget ladder | `functions/src/lib/markdown/budget.ts:47-51` |
| Scale assumptions the project states | `docs/architecture/overview.md:35,80-86` |
