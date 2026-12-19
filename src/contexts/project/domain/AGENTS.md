<a id="project--待辦草稿與收錄"></a>

# Project · Planning and tracking

## Objectives and scope

- **MUST** Define the planning objective, scope, inclusion criteria and effect of regrouping, removal and closure. Separate planning authority from execution. Project closure cannot terminate source work.
- **MUST** Distinguish inclusion, priority, ordering, grouping, assignment and dependencies. Specify which values vary by Project and which facts follow the referenced work.
- **MUST NOT** Create multiple work facts for different views or interpret a filter as a lifecycle transition.

## Plans and dependencies

- **MUST** Separate baseline, revised plan, forecast, commitment and actual dates. Distinguish planned effort, confirmed capacity and recorded time. Define dependency direction, type, scope, conflict handling and invalidation. Reject cycles where acyclicity is required.
- **MUST NOT** Rewrite execution history when replanning, infer a resource commitment from a schedule or duplicate source dependency authority.
- **SHOULD** Retain the rationale for significant changes to scope, dependencies or dates.

## Planning values and resource demand

- **MUST** Locate a planning value by Project, Item and field definition. Distinguish field configuration, an Item's value and the view that selects it. Represent a resource request by its required input, unit and period where relevant. Leave confirmation of availability and use to Resource.
- **MUST NOT** Introduce a separate lifecycle for a date, objective or progress label solely because a view displays it. Require an independent planning decision before promoting a field to a model.
- **SHOULD** Exercise two Projects with different dates or priorities for the same Issue. Change one field and remove a view. Verify the other Project's values, the source Issue and confirmed allocations remain unchanged.

## Progress, delivery and views

- **MUST** Define denominators, weights, completion criteria and the treatment of added, removed, cancelled and reopened work. Distinguish work completion, milestone attainment, delivery and acceptance.
- **MUST** Distinguish unknown, unavailable and inaccessible sources internally without disclosing protected facts. Specify how transfers or access loss affect projections, fields and counts.
- **MUST NOT** Count missing evidence as completion, write progress back as source state or infer source access from view access.
- **SHOULD** Rebuild projections from eligible facts and compare results after reordering, retries and source changes. Verify schedule conflicts and dependencies independently of progress.

## Todos, drafts, and inclusion

- **MUST** Use the [model](../model.md) to distinguish personal Todos, drafts within a Project, and Items referencing an Issue. Accept Todo handoffs only when the Todo is incomplete, unassigned, undeleted, and consistent with the original intent. Preserve explicit date fields and the Todo; verify that the original Todo cannot be reopened after handoff.
- **MUST** Preserve Item identity, the archived flag, and Project field values when converting a draft; replace only the draft contents with the stable Issue ID. Verify redelivery of the same intent, conflicts with a different Issue, and rejection of deleted drafts.
- **MUST** Verify Todo completion, planning status Done, and Issue closure separately. None of these states may independently determine either of the other two.

## L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Keep planning revision, task lifecycle and source reference distinct.
- **MUST NOT** Introduce a second decision in a mapper or read model.
- **SHOULD** Recheck source visibility after transfer with unchanged project revision.
