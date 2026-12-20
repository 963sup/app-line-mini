# Persistence Adapters

[Current Architecture · Infrastructure Technical Implementation](../../../docs/development/architecture.md#infrastructure-技術實作)

Place persistence implementations according to data owners. Each Context's Ports, collection inventory, and business invariants determine the accessible data scope; Firebase handles technical transactions and Bootstrap assembles cross-domain collaboration.

| Location                                                                               | Responsibility                                                                           |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `<context>/firestore/`                                                                 | Firestore Adapter of the source Context                                                  |
| [firestore/owner-generation-page.server.ts](firestore/firestore-owner-generation-page.server.ts) | Named shared pagination mechanism                                                        |
| [IAM](iam/)                                                                            | Accounts, rosters, invitations, and group matching                                       |
| [Project](project/)                                                                    | Projects, tasks, and repository relationships                                            |
| [Resource](resource/)                                                                  | Workforce matching, finance and points, physical resources, files, and knowledge entries |
| [Repository](repository/README.md)                                                     | Repositories, announcements, conversation snapshots, and confirmation dates              |

Locate the source `firestore-collections.json` and `contracts/<module>-persistence.api.ts` (when present) from the [Context Index](../../contexts/README.md), then consult the Bootstrap dependency providers for transactions and consumers. Data read/write implementations belong in this directory; Bootstrap providers only inject named source capabilities, use cases, and transaction scopes. All Firestore collection and document reads/writes follow source inventories and architecture checks.

Account and Relationship are merged into IAM, and Content into Repository. This transfer changes only source inventories and Adapter paths; existing collections, document keys, and ownership generations remain unchanged. Relationship remains a pure model.

Technical sharing handles only equivalent transaction, pagination, or data transformation semantics, not business authorization or state transitions.

[Integration Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/README.md)

<a id="交易技術底座"></a>

## Transaction Infrastructure

UnitOfWork: (interface), +run(work) Promise; UnitOfWork ← firestoreUnitOfWork; firestoreUnitOfWork ⇢ runFirestoreTransaction; readFirestoreSnapshot ⇢ runFirestoreTransaction : readOnly; runFirestoreTransaction ⇢ TransactionScope : recreated for each attempt.

[Project](project/firestore/project-main.server.ts) change passes the current scope directly; owner version checks, source reads, and draft conversion use the same transaction. See [Lifecycle Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project/project-lifecycle.test.ts) and [Draft Conversion (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts).

[Firestore executor](../integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts) retains readOnly, readTime, and maxAttempts. The source use case determines consistency scope.

Existing transaction? (No) → Select a read-only snapshot or Unit of Work according to the source; Existing transaction? (Valid Scope supplied) → Join after checking the same database; Existing transaction? (Transaction only) → Does withFirestoreTransactionScope find a root Scope?; Does withFirestoreTransactionScope find a root Scope? (Yes) → Join after checking the same database; Does withFirestoreTransactionScope find a root Scope? (No) → Bind temporarily within the current callback; invalidate on exit.

[Scope registry](../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts) manages lifecycle. Never retain Scope outside the callback.

Native callbacks can use transaction and scope directly. [Native Execution Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/firebase-transaction-boundary.test.ts) covers concurrency, rollback, SDK retries, nested scopes, database isolation, and fixed readTime. [Repository Inbox (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts) historical pagination and current authorization use separate snapshots.

[stableTupleKey](firestore/firestore-stable-tuple-key.server.ts) computes SHA-256 over the UTF-8 encoding of an ordered JSON tuple. Each source retains its original namespace, order, and normalization. Hashes of original text and binary content are defined separately by the source. [Legacy Key Encoding Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/persistence-mechanisms.test.ts) · [Data Readback Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/global-resource-pages.test.ts)

[Repository Records](firestore/firestore-repository-record.server.ts) validate ownerId, repositoryId, ownerGeneration, and id. Group tools also validate the embedded ID and [Confirmation Source](../../contexts/collaboration/repository/model.md#交談證據與後續效果). Return undefined only for missing records. If a record exists but its location differs, return null to prevent an adoption flow from overwriting another source. Personal expense claims separately validate the user, draft or claim kind, embedded ID, and document key.

Read at most 26 records after the cursor in document ID order → Is there a 26th record?; Is there a 26th record? (Yes) → Take the first 25, using the 25th record's ID as cursor; Is there a 26th record? (No) → Take all with a null cursor; Take the first 25, using the 25th record's ID as cursor & Take all with a null cursor → Filter the projection afterward; continue even empty pages using the physical cursor.

[documentIdPage](firestore/firestore-document-id-page.server.ts) applies to authorized current-generation repository data and personal to-dos. Composite notification time cursors and Points account version cursors are defined by their respective sources.

## Messaging

[Transport collections](messaging/firestore-collections.json) are technical records owned by the messaging persistence adapters. They do not grant permissions. LINE Inbox and Outbox retain their existing document keys and join the source transaction when staging work. MINI App notification sessions have separate token and consumption state. Telegram reserves a single diagnostic response per bot and update. Keep provider requests outside replayable transactions.
