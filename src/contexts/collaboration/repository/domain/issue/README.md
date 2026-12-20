<a id="issue-領域契約"></a>

# Issue Domain Contract

[Current architecture · Domain module development baseline](../../../../../../docs/development/architecture.md#領域模組的開發基線)

- An Issue belongs to exactly one source Repository. Stable IDs are used for cross-resource relationships, and display numbers are interpreted within Repository scope. Issue owns its content, assignment, execution, verification, closure, and reopening.
- The [Issue Relationship Graph](../issue-relation-graph/README.md#spec) manages edges between endpoints. Sub-issues express decomposition relationships from Issue to Issue, with at most one direct parent per child. Reject self-links and cycles. When reparenting, checks for parent uniqueness and acyclicity must share the consistency boundary of the write, including concurrent commits.

- Issue relationships (cross-repository decomposition) → At least Triage in both repositories; At least Triage in both repositories (create a sub-issue) → Also require issue creation permission in the destination repository; At least Triage in both repositories (attach existing sub-issue) → Validate the complete cross-repository graph.
- Also require issue creation permission in the destination repository → Validate the complete cross-repository graph; Validate the complete cross-repository graph → One direct parent, at most 100 direct children per parent, at most 8 levels; Issue relationships (cross-repository blocking) → Triage on command endpoint, read access on the other endpoint.
- Triage on command endpoint, read access on the other endpoint → Unique pair per direction; One direct parent, at most 100 direct children per parent, at most 8 levels → Reject self-links and cycles; Unique pair per direction → Reject self-links and cycles.
- Reject self-links and cycles → Determine visibility of each endpoint independently; One direct parent, at most 100 direct children per parent, at most 8 levels → During concurrent reparenting, parent uniqueness and acyclicity checks must succeed together with the write.

[Creation and Comment Receipts](../../../domain/repository-issue-publication.model.ts) first verify the original intent. When a creation request is retried after issue revisions, restore mentions only from the first-version event of the same Issue in the same repository. Comment retries must match the original text receipt and the comment must not have been deleted; do not recompute mentions, advance collaboration revisions, or emit events again.

Evidence references are restricted to the same repository.

- Support independent Issue creation or referencing file revisions in the same repository. Document blocks can reference issues through ResourceRef; the reference does not change work state.
- [Cross-repository Follow-up Work](../../model.md#跨庫後續工作) explicitly creates an Issue in another repository of the same Owner from a closed source Issue, preserving the original Issue without creating parent-child or blocking relationships. Identify retries with [Success Receipts](../../../domain/repository-issue-follow-up.model.ts).
- Preserve both endpoint Issues when removing decomposition or dependency relationships. Closing a parent changes only that parent. Issue closure must distinguish Done, Not planned, and Duplicate. Project field synchronization remains a target; if a same-Owner Project later enables Issue status synchronization and the options comply with the [Project Item Contract](../../../project/domain/planning/project-item.md), update the Issue through the source use case. All of these operations retain existing fulfillment acceptance.

<a id="移轉目標模型"></a>

## Target Transfer Model

- Independent transfer command → Open, same Owner, and authorized in both repositories?; Open, same Owner, and authorized in both repositories? (No) → Reject; Open, same Owner, and authorized in both repositories? (Yes) → Private source transferred to a public repository?
- Private source transferred to a public repository? (Yes) → Reject; Private source transferred to a public repository? (No) → Handle repository-local relationships invalidated by the transfer before committing; Handle repository-local relationships invalidated by the transfer before committing → Retain stable ID and assign a number in the destination repository.
- Retain stable ID and assign a number in the destination repository → Reauthorize the source; historical acceptance retains its original evidence.

[Issue Read Model](../../../domain/repository-issue-read-model.model.ts) retains independent revisions for source work, comments, and timeline. [Views](../../../domain/repository-issue-select-issue-view.model.ts) filter only authorized data; [Participants](../../../domain/repository-issue-participants.model.ts) aggregate known authors, current assignees, and comment authors without granting read eligibility.

<a id="驗收"></a>

## Verification

- Acceptance covers cross-repository attachment, relationship removal, cycles, and concurrent reparenting. Two competing writes must not create two parents for one child or form a cycle.

[Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/issue/manage-issue.test.ts) · [Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [edit-issue.ts](../../../application/repository-edit-issue.command.ts), [run-follow-up.ts](../../../application/repository-run-follow-up.command.ts), [manage-issue.ts](../../../application/repository-manage-issue.in-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Acceptance covers source isolation for same-numbered Issues and valid state transitions.

[Operations and eligibility](../../ports.md) · [Model](../../model.md)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

R1 and R2 each have Issue 7 (close only R1 and reread by repository and number) → R1 closed, R2 unchanged; R1 and R2 each have Issue 7 (no new state transition) → Do not append a second closure history entry; R1 and R2 each have Issue 7 (reopen and close only the R1 Issue again) → Append a closure event; R2 unchanged.

[Delivery stages](../../CONTEXT.md) · [Responsibility boundary](#architecture) · [issue.ts](../../../domain/repository-issue.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-lifecycle.test.ts)

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Names in the diagram describe intents and facts.

Successful CloseIssue on IssueDetail produces IssueClosed; successful ReopenIssue produces IssueReopened. Handle only the same Issue; rejection produces no success event.

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Compare states of same-numbered Issues in two repositories to confirm that closure only affects the target Issue, including operation and test paths.

[Participation Oracle](../../../../../../docs/oracles/repository/issue-participation.md) checks assignment selection and stable participant IDs independently of access.
