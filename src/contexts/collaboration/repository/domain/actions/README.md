<a id="repository-actions-領域契約"></a>

# Repository Actions Domain Contract

[Current architecture · Domain module development baseline](../../../../../../docs/development/architecture.md#領域模組的開發基線)

Actions uses official GitHub documentation as the basis for product semantics and user experience; IAM evaluates resource access, and named Integrations wire external execution.

- Manual trigger → Public Snapshot inventory; Explicit Owner configuration → Daily at UTC 03:00; Explicit Owner configuration → Issue closure.
- Daily at UTC 03:00 → Public Snapshot inventory; Issue closure → Public Snapshot inventory; Public Snapshot inventory → Enable/disable, cancel queued runs, rerun.
- Public Snapshot inventory → Fixed artifacts and Run details.

Internal source event subscriptions also exist. Generic multi-Job execution, external Runners, YAML, and reusable Actions remain out of scope.

<a id="單次操作預約mvp"></a>

## One-time Operation Scheduling (MVP)

Scheduling is neither equipment allocation nor attendance, nor a separate Workflow Run mechanism. Rich Menu and Actions pages share the [Shortcut Entry Point](../../../../../app/pages/quick/quick-appointment.route.tsx), currently limited to project.task.create. A scheduled appointment stores the user, Repository, Owner generation, to-do name, earliest execution time, and request identifier; retries reuse the original record. Existing scheduleAppointments stores appointments and terminal states, retaining management eligibility and creation rules from the source to-do operation. At maturity, revalidate the account, source, and generation, then commit the to-do and terminal state in one transaction; cancellation is limited to pending appointments. Rejection is terminal, while transaction errors leave the appointment pending. Do not backfill or rewrite historical data.

The current [Schedule Entry Point](../../../../../bootstrap/operations/repository/actions/repository-scheduled-actions.server.ts) processes at most 20 records per round and scans daily at UTC 03:00; the specified time is a lower bound, not a punctuality guarantee. No recurring schedules, arbitrary Operation dispatch, result pushes, or workforce observability have been added. Actual deployment frequency requires separate confirmation.

<a id="自動化目錄"></a>

## Automation Catalog

The [Catalog](../../../domain/repository-actions-automations.model.ts) stores stable identifiers and event mappings. When adding subscriptions, verify [Wiring](../../../../../bootstrap/events/bootstrap-repository-event-bus.server.ts) and [Contract Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/contracts/actions/automations.test.ts) together. Pending deliveries use existing subscription names; plan migration before renaming.

- [Timing Rules](../../../domain/repository-actions-attempt-timing.model.ts) are shared by queuing, completion, reruns, execution details, public statistics, and internal receipts. Written times must be representable as ISO timestamps and correctly ordered. Historical details omit invalid timestamps. Public statistics may include queue time separately; internal averages include only receipts with both intervals complete. Missing values do not change counts or conclusions.
- Public Workflows can be filtered, measured, and inspected through execution records. Manual, daily, and closure triggers share the same snapshot inventory. Persistence reads and [Public contracts](../../../contracts/repository-actions-read-action-runs.contract.ts) share the [Trigger Catalog](../../../domain/repository-actions-automations.model.ts); event names alone cannot identify rerunnable Runs. Actual configuration and operation permissions are returned by repository queries.
- Related business automations describe only supported rules. Repository determines collaboration, assignment, mentions, and LINE group notifications, and provides milestone dates and read eligibility. Account determines achievements and evaluates [Personal Deadline Reminders](../../../../governance/iam/CONTEXT.md#個人提醒與公告已讀) through shared scheduling, saving delivery receipts. Finance determines check-out submission eligibility. Subscriber identities, financial results, and delivery records are not disclosed here.
- Internal closure receipts are for source observability only and excluded from public lists, details, and output contracts. [Repository Scheduling](../../../../../bootstrap/operations/repository/actions/repository-scheduled-actions.server.ts) handles pending event deliveries, pending Runs, and due snapshots. Account deletion, cross-source reminders, and message delivery retain their respective handlers.

<a id="資源與歸屬"></a>

## Resources and Ownership

- A Workflow belongs to exactly one Repository. A Repository can have multiple Workflows, and a Workflow can have multiple Workflow Runs. Its stable identifier must remain traceable across renames; enabling and disabling are named operations.
- Workflow Run records one triggered execution, storing its trigger source, actor or system identity, input, and actual Workflow version used. Rerunning appends an Attempt under the same Run, retains previous execution results, and distinguishes the original trigger actor from the rerun actor.
- Job results belong to a particular Attempt, while Step results belong to a particular Job. Logs and Artifacts are execution artifacts located through their owning execution record; retention follows their contracts.
- If a reusable Action is needed, define it as an independent execution unit referenced by a Step, explicitly recording source and version. Cross-repository reuse requires a named contract and separate checks of source policy and execution repository permissions.
- Do not conflate Actions, Workflow, Workflow Run, and IAM Action. Actions is the name of a tab and capability; IAM Action is the operation intent in authorization evaluation.

<a id="操作與授權"></a>

## Operations and Authorization

- Define preconditions and authorization separately for reading, manual triggering, cancellation, rerunning, enabling, and disabling. Manual triggering requires Repository Write capability and an explicitly manually runnable Workflow. At commit, recheck current eligibility, Repository state, Workflow version, and policy.
- Preserve Run state and conclusion. The current single atomic Job allows direct cancellation while queued; a completed Attempt must not be rewritten to another conclusion. Retrying the same trigger intent must not create a second Run. Concurrent reruns must not reuse Attempt sequence numbers.
- Reading states, logs, and artifacts follows current IAM decisions, including direct links and reads after revocation. Execution identity uses explicit, least-privilege resource permissions. Reruns must check current policy and must not obtain additional permissions through historical records. Secrets must not appear in persisted inputs, logs, artifacts, or the browser.
- Disabling a Workflow or archiving a Repository prevents new triggers and retains lawfully readable history. How an in-progress Attempt terminates, completes, or is preserved must be explicitly defined and accepted by the use case.
- Do not replace triggering, cancellation, or reruns with generic CRUD, or present fabricated execution results as production capabilities.

<a id="導覽與驗收"></a>

## Navigation and Acceptance

- Actions is a top-level Repository tab, following GitHub's Workflow filtering, Run list, and Run detail hierarchy. Details use stable Run IDs; when actual execution data exists, present results by Attempt, Job, and Step. App Pages assemble public Repository Features, Routes wire pages, and use cases maintain authorization and state transitions.
- Actions check-in and check-out are initiated by manual buttons next to the repository name and call named Activity operations directly, retaining session receipts and location authorization. Attendance records use `/actions/activity`, create no Workflow Run, and provide neither scheduling nor reruns. Workflow lists include only workflows in the public catalog; internal Issue closure records appear in neither lists nor direct details. Internal subscribers listen for `issue.closed`. The closure transaction saves the source event and each subscriber's pending delivery record under the [Parent Event Bus Contract](../../CONTEXT.md#repository-event-bus). After commit, Actions records the Run, and Account independently determines personal achievements. Failures retain pending deliveries. Vercel Cron retries daily; production configuration requires CRON_SECRET. Public Snapshot inventory event and time triggers use the named contracts below; other trigger types require separate operation contracts.
- Read caching uses Repository-owned Query Keys that include the signed-in principal and Owner. Actions UI and workspace revocation handling share the same prefix. [Current Wiring](../../CONTEXT.md)
- Do not expose arbitrary code execution without production execution capabilities and permission boundaries.
- Avoid prebuilding YAML compatibility layers, a Marketplace, or self-hosted Runners without concrete use cases.

[GitHub Actions Concepts](https://docs.github.com/en/actions/get-started/understand-github-actions) · [Manually Running a Workflow](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/manually-running-a-workflow) · [Rerunning Workflows and Jobs](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/re-running-workflows-and-jobs)

<a id="內部訂閱觀測"></a>

## Internal Subscription Observability

Retain existing public Workflow catalog policies. The source observer records DeliveryAttempt for actual Issue closure delivery: success is committed in the same transaction as the Run receipt, and an independent observation transaction after an error must not overwrite the same success fact or prevent original pending delivery recovery. Maintain/Admin can read stored aggregates; individual internal Run details are not public. Average duration is measured from subscription start until persistence or error observation; error proportion represents only observed delivery attempts, not Job or Runner billing or terminal failure rate. See [Insights Specification](../../../../../../docs/design/repository/insights/ui-spec.md) for retention and limits.

<a id="最小可執行切片"></a>

## Minimal Executable Slice

[manual-workflow.ts](../../../domain/repository-actions-manual-workflow.model.ts) defines fixed snapshots, Runs, and bounded Attempts; [Application Flow](../../../application/repository-manual-workflow.command.ts) handles authorization, queuing, completion, cancellation, and reruns. Run/Attempt is the sole result source; Job/Step/Log/Artifact present actual results rather than maintaining separate work states. Each Run has at most 10 Attempts; reruns use the original Commit rather than the latest HEAD. The public catalog includes only snapshot-inventory; internal source subscriptions remain unavailable for external execution. See [API Inventory](../../../../../routes/api/README.md) and [Operation Inventory](../../../../../../docs/development/operations.md) for entry points and operation IDs.

<a id="自動觸發"></a>

## Automatic Triggers

`repository.workflow.configureTriggers` configures daily and issueClosed using current Owner management permission, configuration revision, and request receipt; both are disabled by default. The daily window retains existing Vercel Hobby Cron (starting at UTC 03:00, with no minute-level guarantee), and overdue recovery coalesces missed windows. An independent named consumer processes source closure events in the delivery transaction; only events occurring after configuration qualify. Execution depends on the configuring actor's current Owner/Write eligibility, source ownership generation, enabled Workflow, and unarchived Repository, using the fixed Commit of the default branch at that time. Run ID is uniquely determined by repository, workflow, and source event ID or due window; results and delivery acknowledgment or the next window are committed atomically. The original actor field stores the configuring actor, while the source event Actor is stored separately. Revocation stops automatic execution; re-enabling or disabling invalidates old authorization revisions. Only existing bounded Snapshot inventory is executed; arbitrary code is not supported.

<a id="工作流程與打卡分流--readme"></a>

## Workflow and Attendance Separation · README

Start with [Workflows](../../../domain/repository-actions-workflows.model.ts) and [Activity Contract](../../../../operations/contracts/workforce-activity.schema.ts).

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [commands/actions/manual-workflow.ts](../../../application/repository-manual-workflow.command.ts), [ports/out/actions/manual-workflow.ts](../../../application/repository-manual-workflow.out-port.ts), [read-action-runs.ts](../../../application/repository-read-action-runs.out-port.ts).

<a id="工作流程與打卡分流--architecture"></a>

### Workflow and Attendance Separation · ARCHITECTURE

The UI may share navigation, but not authorization, receipts, or state machines. A Workflow result cannot prove a user's attendance.

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Check workflow definitions separately from individual execution results. A retry adds an Attempt under the same Run and preserves the workflow snapshot for that execution.

[Operations and eligibility](../../ports.md) · [Model](../../model.md)

<a id="對照案例"></a>

### Comparison cases

Pure decision cases, without enabling any new workflow (completed failure, fewer than ten attempts, retry not before completion) → Retain Run and workflow snapshot, append queued Attempt, and clear conclusion; Pure decision cases, without enabling any new workflow (not completed or already ten attempts) → Reject.

[Delivery stages](../../CONTEXT.md) · [Responsibility boundary](#architecture) · [manual-workflow.ts](../../../domain/repository-actions-manual-workflow.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/actions/manual-workflow.test.ts)

<a id="spec-工作流程與打卡分流--spec"></a>

<a id="工作流程與打卡分流--spec"></a>

### Workflow and Attendance Separation · SPEC

Personal attendance and automation results on the same page can be inspected separately.

Operation purpose (personal attendance) → Named Activity operation; Operation purpose (execute automation) → Actions Workflow; Named Activity operation → Query activity sessions; Actions Workflow → Query Run and Attempt.

After a synthetic account manually checks in, verify the Activity operation does not directly create a manual Workflow Run. Rerunning an existing workflow should not produce attendance records.

<a id="plan"></a>

<a id="施工順序"></a>

## Implementation sequence

<a id="工作流程與打卡分流--plan"></a>

### Workflow and Attendance Separation · PLAN

Check Actions page buttons and attendance record routes against Activity receipts. Independently regression-test manual Workflows and reruns.

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish workflow definitions from individual execution results, including operation and test paths.

<a id="工作流程與打卡分流--todo"></a>

### Workflow and Attendance Separation · TODO

- [ ] Verify /actions/activity is separate from workflow history, with no scheduled attendance entry point.
