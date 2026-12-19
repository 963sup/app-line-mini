<a id="從文件到工作規劃"></a>

# From documents to work planning

[Repository source contract](../../../src/contexts/collaboration/repository/CONTEXT.md) · [Project source contract](../../../src/contexts/collaboration/project/CONTEXT.md) · [Resource governance](../../../src/contexts/domain-map.md)

<a id="目的與公理"></a>

## Purpose and axioms

Users need to know where work originates, which work is complete and which dependencies remain unresolved. Raw data, work commitments and management views have separate lifecycles.

| Axiom                                                                                         | Testable implication                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Documents describe facts; creating work requires explicit intent.                             | "Profit · Unit SET · Quantity 1" may remain a text row forever. Unchecked rows have no creation request.                                                                                   |
| The same work item can appear repeatedly, and each occurrence can be delivered independently. | Original rows with the same name retain distinct columns; copies of the same source across locations share a column. Renaming, reordering and copying again do not change column identity. |
| Labels express classification; source ownership determines authorization.                     | Identically named labels in two repositories still count separately by repository. Statistics and relationship endpoints must disappear after revocation.                                  |
| Completion is a fact of the source Issue.                                                     | Setting Project Status to Done does not change the close reason; reopening reduces the completed count.                                                                                    |
| Rebuildable views retain only query settings.                                                 | Deleting a matrix view does not delete work items, inclusions or work.                                                                                                                     |

<a id="一次交付的資料流"></a>

## Data flow for one delivery

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[Fixed file revision] -->|Extract, review, correct and commit| B[Block document]
    B -->|Select location labels and original work items within a repository| C[Copy by label into one draft]
    C -->|Explicitly select locations| D[Create Issue]
    D -->|Each project selects its own items| E[Matrix partitioned by repository]
```

Templates define columns; explicit text position selection determines alignment. Original rows with identical names stay distinct; existing documents are not backfilled. The server verifies the commit and position, preserves the source, copies valid labels and creates the Issue in one transaction. Reconcile redelivery against the original request.

Matrix reuses existing inclusion operations, authorization, filtering and sorting. Select a nonempty cell to inspect work. Selecting 18 rows for each of 26 locations gives 468 positions. If only 10 alignable Issues are created and included, four of them completed, show 4/10. Full plan coverage requires a separate definition of plan scope.

<a id="以-acb-報價單走一次"></a>

## Walkthrough with an ACB quotation

<a id="diagram-02"></a>

```mermaid
flowchart TD
    A[Each quotation row has 1 SET; retain original unit and quantity] -->|Selected| B[Forklift unloading]
    A -->|Selected| C[Move and position new ACB]
    A -->|Not selected| D[Skip the profit line item]
    B --> E[Apply location labels A01 and A02]
    C --> E
    E --> F[Preview four copies]
    F --> G[Create and include three work items in this example]
    G --> H[A01 · 1 of 2 complete]
    G --> I[A02 · 0 of 1 complete]
    H --> J[Total progress 1 / 3]
    I --> J
```

Split movement and positioning only if assignment, acceptance or blocker tracking needs to be separate. Select a populated cell to verify work item numbers and details.

An empty cell for A02 movement and positioning cannot distinguish uncreated, not included, archived, filtered or invisible work. Tooltips must respect read permissions. To track uncreated work, define read permissions for the plan population first, then calculate coverage and completion separately.

<a id="假設排程"></a>

### Hypothetical schedule

Dates and work sequences are illustrative only; schedule visible work items only.

<a id="diagram-03"></a>

```mermaid
gantt
    title Example schedule for three work items
    dateFormat YYYY-MM-DD
    axisFormat %m-%d
    section A01
    Unloading :done, a, 2026-01-05, 1d
    Moving and positioning :b, after a, 2d
    section A02
    Unloading :c, 2026-01-06, 1d
```

When viewing work items by completion status, present incomplete and completed items separately according to current source work item state.

<a id="責任與依賴"></a>

## Responsibilities and dependencies

| Business decision                                                                              | Owner                                                                 | Allowed dependencies                                                                                       |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| File and fixed revision                                                                        | [Resource.Information](../../../src/contexts/operations/resource/ports.md#files) | Resolve the requested revision under current source access. Never substitute the latest version.           |
| Documents, blocks, template positions, labels, Issues, parent-child and blocking relationships | Repository                                                            | Branch commits, creation intent and same-repository assignment transactions                                |
| Inclusion, archive, fields, views and statistics                                               | Project                                                               | Authorized Repository source projections, without querying raw documents or reconstructing classifications |
| Presentation and navigation                                                                    | App                                                                   | Named queries and commands; retain results of each step in multi-step workflows                            |

<a id="批次開立"></a>

## Batch issue creation

<a id="diagram-04"></a>

```mermaid
flowchart TD
    A["Same document, no Issue at this position, valid title length"] --> B["Start with none selected. Select all copies or choose individually."]
    B --> C["Confirm count"] --> D["Submit each independently using the existing Issue operation"]
    D -->|Success and another item on page| D
    D -->|Complete, rejected or unconfirmed| E["Stop and reload. Keep successful changes."]
    D -->|Leave page| F["Stop sending"]
```

Manual linking is separate from source creation. Project inclusion is decided separately.

<a id="工序建議關係圖與問答"></a>

## Work sequence suggestions, relationship diagrams and questions

<a id="公理與責任"></a>

### Axioms and responsibilities

| Axiom                                                    | Design decision                                                                                                               | Counterexample and acceptance                                                                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Suggestions require evidence; someone owns decisions.    | Repository uses only committed text explicitly selected by the user; the model classifies and extracts.                       | "Move and position new ACB" may suggest "move" and "position". "Assemble screws", which does not appear, cannot masquerade as original text. |
| Relationships have direction and states have timestamps. | Authorized Issue details provide one-hop neighbors and current state for that read. Each navigation requeries the new center. | If A blocks B, B's downstream does not include A. Closing A preserves the relationship but removes it from unresolved blockers.              |
| Answers cannot exceed visible evidence.                  | The view computes deterministic questions from authorized data and links evidence back to its source.                         | No results means only that no evidence exists in the visible scope. Items not included, revoked or empty cells cannot count as incomplete.   |

<a id="使用流程與限制"></a>

### Usage and limits

<a id="diagram-05"></a>

```mermaid
flowchart TD
    A["Create an Issue from a row. Keep the original text and pinned source."] --> B["Show what data will be sent. Let the user request one AI task sequence."]
    B --> C["Accept, edit, delete or use a suggestion as the title, or discard all suggestions for this row"]
    C --> D["Create the Issue using the existing form, label rules and retry contract"]
    E["Issue details: upstream, downstream, parent-child, document position, file evidence"] --> F["Choose a direction by question, page through results and focus on a readable neighbor"]
    G["Project matrix work item column: query visible incomplete locations"] --> H["Group by source repository, template key and label; link to work"]
```

Issues do not recurse or accumulate across pages. Expansion reuses authorization for labels and milestones; editing and project inclusion have distinct entry points. Incomplete is the complement of completed, includes other close reasons, and is distinct from still open.

<a id="依賴與驗證"></a>

### Dependencies and verification

[Repository rules](../../../src/contexts/collaboration/repository/CONTEXT.md#工序建議與關係查詢) and [Project rules](../../../src/contexts/collaboration/project/CONTEXT.md#工項矩陣) own business semantics. Extracting original text adds only one suggestion query, reusing version reads and model transport. Rebuild diagrams and question answers from existing queries without introducing graph databases, vector stores, background synchronization or cross-user caches. Model refusal, invalid fields, missing credentials and stale sources cannot produce work. A simulated provider proves only the protocol and safeguards; actual recognition quality requires independent verification.

<a id="從可追溯建議到跨地點問答"></a>

## From traceable suggestions to cross-location questions

<a id="公理"></a>

### Axioms

| Axiom                                                                                | Verifiable result                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The same work source can support analogies, but cannot prove that new work occurred. | A01's copy from the same template has completed "Assemble screws"; A02 can reference and edit it. Stop suggesting if the source is invalid or A02 already has work with the same name.                                                                |
| Every segment of a provable path must have evidence.                                 | Unloading blocks movement, and movement blocks positioning. When the intermediate work is closed or invisible, unloading no longer blocks positioning along that path. Parent-child, file, document and milestone links do not create blocking edges. |
| A question may select evidence, never fabricate it.                                  | "What blocks A01 positioning?" first restricts location and work item. Users resolve ambiguous identical names. If no location is given, query locations and list rereadable work in the result.                                                      |

<a id="使用流程"></a>

### Usage flow

<a id="diagram-06"></a>

```mermaid
flowchart TD
    A["Document row creation form: expand historical references"] --> B["Reload the revision and Issue in scope. Check template position and commit history."] --> C["Link the source number. Applying a suggestion changes only the title."]
    D["Project matrix: request relationship diagram details"] --> E["One authorized Project snapshot with items, positions, sources, file evidence and named links within and across repositories"]
    E --> F{"Select Issue or enter question"}
    F -->|Decidable| G["Filter by location, target and blockers. Show visible evidence for each segment and link to the project item."]
    F -->|Unclear pattern| H["Ask user to rephrase"]
    E --> I["Reverse lookup by fixed file revision, document position or milestone, then select Issue"]
```

Original-text AI, historical analogy, Issue creation, parent-child and blocker assignments are independently decided. History is not sent to external models. Ordinary lists and summaries do not read the graph. "Which locations cannot be positioned because movement is incomplete?" is an example of a supported constrained question.

<a id="邊界與失效"></a>

### Boundaries and invalidation

Resource.Information owns file revisions. Repository owns document versions, classifications, Issues, evidence relationships and source access. Project owns inclusions and views.

**Acceptance example.** Link revision A to an Issue and include it in a Project. Publish revision B. The evidence link still resolves A for an authorized reader. Revoke file access and verify the view discloses neither revision through the link. Removing the Project Item leaves the Issue and its evidence relationship intact.

The view performs bounded queries only on the latest successful snapshot, hiding old answers on error or during reread. Exploration uses stable Issue IDs to avoid cycles and limits depth, visits and entries per page. Identical numbers in different repositories are not merged. Revoked, archived, filtered or missing intermediate nodes cannot be traversed. Distinguish absent evidence, truncated scope, read failure and unclear questions.

Use local constrained Chinese and English question patterns without sending project data to language models. This does not answer unstated occupational safety dependencies or infer edges from similar names. Cross-project search, arbitrary-language inference, model quality evaluation and persistent graph indexes require separate needs before evaluation.
