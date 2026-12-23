import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { useWorkflowRuns } from './repository-use-workflow-runs.model'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import { download } from '@/interfaces/shadcn/lib/download'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { CircleCheck, CircleSlash, CircleX, Clock } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  attemptTiming,
  hasBranchHead,
  isAttemptTime,
  snapshotWorkflow,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type {
  WorkflowCommand,
  WorkflowId,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { useVersions } from '../version-control/repository-version-queries.model'
import { run as readWorkflow } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/actions/read-manual-workflow.functions'
import { manageWorkflow } from './repository-workflow-client.model'

type Intent = WorkflowCommand extends infer T
  ? T extends WorkflowCommand
    ? Omit<T, 'subject' | 'ownerId' | 'repositoryId' | 'requestId'>
    : never
  : never
type ActionsProps = {
  subject: string
  ownerId: string
  repositoryId: string
  workflow?: WorkflowId
  renderRun?: (id: string, label: string) => ReactNode
  runId?: string
}

/** Never carry an unconfirmed command into a different actor or repository. */
export function RepositoryActions(props: ActionsProps) {
  return (
    <WorkflowActions
      key={JSON.stringify([
        props.subject,
        props.ownerId,
        props.repositoryId,
        props.workflow,
        props.runId,
      ])}
      {...props}
    />
  )
}

function WorkflowActions({
  subject,
  ownerId,
  repositoryId,
  runId,
  workflow,
  renderRun,
}: ActionsProps) {
  const scope = { subject, ownerId, repositoryId }
  const cache = useQueryClient()
  const { sources, useView, useCommand } = useRepository()
  const prefix = [...sources.actions(subject, ownerId), repositoryId]
  const query = useWorkflowRuns(subject, ownerId, repositoryId, runId, workflow)
  const settingsKey = [...prefix, 'workflow']
  const stateLabels = {
    skipped: m.workflow_skipped(),
    queued: m.workflow_queued(),
    in_progress: m.workflow_in_progress(),
    waiting: m.workflow_waiting(),
    completed: m.workflow_complete(),
    success: m.workflow_done(),
    failure: m.workflow_failed(),
    cancelled: m.workflow_cancelled(),
  }
  const [filter, setFilter] = useState('')
  const runs = query.data?.filter(
    (run) =>
      runId || !filter || (run.conclusion ?? run.attempts.at(-1)?.status ?? 'queued') === filter,
  )
  const showWorkflow = !runId && workflow === snapshotWorkflow
  const needsSettings = showWorkflow || !!runId
  const settings = useView('workflow', {
    queryKey: settingsKey,
    enabled: needsSettings,
    queryFn: async ({ signal }) => {
      const result = await readWorkflow({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const versions = useVersions(
    scope,
    showWorkflow && !!settings.data?.canRun && settings.data.enabled,
  )
  const [selected, setSelected] = useState('')
  const branch = versions.data?.branches
    .filter(hasBranchHead)
    .find((b) => b.name === (selected || versions.data.defaultBranch))
  const mutation = useCommand('workflow.change', {
    mutationFn: (data: WorkflowCommand) => manageWorkflow({ data }),
    onSettled: () =>
      refreshFamilies(cache, [prefix, sources.insight(subject, ownerId, repositoryId, 'actions')]),
  })
  const busy = mutation.isPending || mutation.isError
  const status = mutation.isError
    ? m.action_unconfirmed_retry()
    : mutation.isSuccess
      ? mutation.data.status === 'ok'
        ? m.action_submitted_verify_run()
        : failureText(mutation.data)
      : undefined
  function send(intent: Intent) {
    if (busy) return
    const data = { ...scope, ...intent, requestId: crypto.randomUUID() } as WorkflowCommand
    mutation.mutate(data)
  }
  return (
    <section className="grid gap-3">
      <h2>{runId ? m.workflow_details() : m.actions_nav()}</h2>
      {status && <p role="status">{status}</p>}
      {mutation.isError && (
        <Button size="sm" variant="outline" onClick={() => mutation.mutate(mutation.variables)}>
          {m.retry_original_request()}
        </Button>
      )}
      {showWorkflow && (
        <article className="grid gap-2 ui-panel">
          <h3 className="font-semibold">{m.snapshot_inventory_nav()}</h3>
          <p className="text-sm text-muted-foreground">{m.snapshot_help()}</p>
          {settings.isError ? (
            <p role="alert">{failureText(settings.error)}</p>
          ) : settings.isPending ? (
            <p role="status">{m.loading_workflow()}</p>
          ) : (
            <>
              <p>{settings.data.enabled ? m.workflow_enabled() : m.workflow_disabled()}</p>
              {settings.data.canManage && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-fit"
                  disabled={busy}
                  onClick={() => send({ action: settings.data.enabled ? 'disable' : 'enable' })}
                >
                  {settings.data.enabled ? m.workflow_disable_btn() : m.workflow_enable_btn()}
                </Button>
              )}
              {settings.data.canManage && (
                <WorkflowTriggers
                  key={settings.data.triggers?.version ?? 0}
                  current={settings.data.triggers}
                  busy={busy}
                  onSave={(values) => send({ action: 'configureTriggers', ...values })}
                />
              )}
              {settings.data.canRun && settings.data.enabled && (
                <>
                  {versions.isPending ? (
                    <p role="status">{m.loading()}</p>
                  ) : versions.isError ? (
                    <p role="alert">{failureText(versions.error)}</p>
                  ) : branch ? (
                    <label className="grid gap-1 text-sm">
                      {m.workflow_branch_label()}
                      <NativeSelect
                        className="w-full max-w-full"
                        value={branch.name}
                        onChange={(e) => setSelected(e.target.value)}
                      >
                        {versions.data.branches.filter(hasBranchHead).map((b) => (
                          <NativeSelectOption key={b.name}>{b.name}</NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </label>
                  ) : (
                    <p className="text-sm text-muted-foreground">{m.workflow_empty_branch()}</p>
                  )}
                  {branch && (
                    <Button
                      size="sm"
                      variant="default"
                      className="w-fit"
                      disabled={busy}
                      onClick={() =>
                        send({
                          action: 'dispatch',
                          branch: branch.name,
                          expectedHeadCommitId: branch.headCommitId,
                        })
                      }
                    >
                      {m.workflow_run_btn()}
                    </Button>
                  )}
                </>
              )}
            </>
          )}
        </article>
      )}
      {!runId && (
        <div className="repo-toolbar resource-list-toolbar">
          <strong>{m.filter_status()}</strong>
          <Badge variant="secondary">{runs?.length ?? 0}</Badge>
          <NativeSelect
            className="ms-auto"
            aria-label={m.filter_status()}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <NativeSelectOption value="">{m.repo_all_states()}</NativeSelectOption>
            {Object.entries(stateLabels)
              .filter(([key]) => key !== 'skipped')
              .map(([key, name]) => (
                <NativeSelectOption key={key} value={key}>
                  {name}
                </NativeSelectOption>
              ))}
          </NativeSelect>
        </div>
      )}
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : !query.data ? (
        <p role="status">{m.loading()}</p>
      ) : !runs?.length ? (
        <p role="status" className="text-sm text-muted-foreground">
          {filter ? m.repo_no_matches() : m.no_runs()}
        </p>
      ) : (
        <div className={runId ? 'grid gap-2' : 'resource-list'}>
          {runs.map((run) => {
            const state = run.conclusion ?? run.attempts.at(-1)?.status ?? 'queued'
            const Icon =
              state === 'success'
                ? CircleCheck
                : state === 'failure'
                  ? CircleX
                  : state === 'cancelled'
                    ? CircleSlash
                    : Clock
            return (
              <article
                key={run.trigger.id}
                className={runId ? 'grid gap-2 ui-panel' : 'grid gap-2 resource-list-row'}
              >
                <h3 className="repo-toolbar font-medium">
                  <Icon
                    aria-hidden
                    className={
                      state === 'success'
                        ? 'size-4 text-green-600'
                        : state === 'failure'
                          ? 'size-4 text-destructive'
                          : 'size-4 text-muted-foreground'
                    }
                  />
                  {m.snapshot_inventory_nav()} · v{run.workflowVersion}
                  <Badge variant="outline">{stateLabels[state]}</Badge>
                </h3>
                {!runId && (
                  <p className="repo-meta">
                    <span>{run.trigger.type}</span>
                    <code>{run.trigger.ref}</code>
                    <code>{run.trigger.commitId.slice(0, 8)}</code>
                  </p>
                )}
                {!runId && renderRun?.(run.trigger.id, formatDateTime(run.trigger.occurredAt))}
                {runId && (
                  <>
                    <p>
                      {m.trigger_event()}
                      {run.trigger.type}
                    </p>
                    <p>
                      {formatDateTime(run.trigger.occurredAt)} ·{' '}
                      {stateLabels[run.conclusion ?? run.attempts.at(-1)?.status ?? 'queued']}
                    </p>

                    <p className="break-all text-sm">
                      {run.trigger.ref} · {run.trigger.commitId}
                    </p>
                    <h4 className="font-semibold">{m.workflow_attempts()}</h4>
                    <ol className="grid gap-2">
                      {[...run.attempts].reverse().map((attempt) => {
                        const elapsed = attemptTiming(
                          attempt.queuedAt,
                          attempt.startedAt,
                          attempt.completedAt,
                        )?.processingMs
                        return (
                          <li key={attempt.number} className="ui-panel grid gap-1 text-sm">
                            <strong>
                              {m.workflow_attempt_label({ n: attempt.number })} ·{' '}
                              {stateLabels[attempt.conclusion ?? attempt.status]}
                            </strong>
                            {isAttemptTime(attempt.queuedAt) && (
                              <time dateTime={new Date(attempt.queuedAt).toISOString()}>
                                {formatDateTime(attempt.queuedAt)}
                              </time>
                            )}
                            {elapsed !== undefined && <p>{elapsed} ms</p>}
                            {attempt.jobs?.map((job) => (
                              <details key={job.id} open={job.conclusion === 'failure'}>
                                <summary className="cursor-pointer">
                                  {job.number}. {job.id} · {stateLabels[job.conclusion]}{' '}
                                  {job.reusedFrom !== undefined &&
                                    m.workflow_reused({ n: job.reusedFrom })}
                                </summary>
                                {job.needs.length > 0 && (
                                  <p>
                                    {m.workflow_needs()} · {job.needs.join(', ')}
                                  </p>
                                )}
                                <ol className="pl-4">
                                  {job.steps.map((step) => (
                                    <li key={step.id}>
                                      {step.number}. {step.id} · {stateLabels[step.conclusion]}
                                    </li>
                                  ))}
                                </ol>
                              </details>
                            ))}
                            {attempt.log && (
                              <p>
                                {m.workflow_log()} · {attempt.log}
                              </p>
                            )}
                            {attempt.artifact && (
                              <details>
                                <summary>{m.workflow_artifact()} · inventory.json</summary>
                                <pre className="whitespace-pre-wrap break-all">
                                  {JSON.stringify(attempt.artifact, null, 2)}
                                </pre>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    download(
                                      'inventory.json',
                                      new Blob([JSON.stringify(attempt.artifact, null, 2)], {
                                        type: 'application/json',
                                      }),
                                    )
                                  }}
                                >
                                  {m.workflow_download()}
                                </Button>
                              </details>
                            )}
                          </li>
                        )
                      })}
                    </ol>
                    {settings.data?.canRun && run.attempts.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {run.conclusion === 'failure' &&
                          run.attempts
                            .at(-1)
                            ?.jobs?.some((job) => job.conclusion === 'failure') && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || !settings.data.enabled || run.attempts.length >= 10}
                              onClick={() =>
                                send({
                                  action: 'rerun',
                                  failed_only: true,
                                  runId: run.trigger.id,
                                  expectedAttempt: run.attempts.length,
                                })
                              }
                            >
                              {m.workflow_retry_failed()}
                            </Button>
                          )}
                        {run.conclusion === null ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              send({
                                action: 'cancel',
                                runId: run.trigger.id,
                                expectedAttempt: run.attempts.at(-1)!.number,
                              })
                            }
                          >
                            {m.workflow_cancel_btn()}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || !settings.data.enabled || run.attempts.length >= 10}
                            onClick={() =>
                              send({
                                action: 'rerun',
                                runId: run.trigger.id,
                                expectedAttempt: run.attempts.at(-1)!.number,
                              })
                            }
                          >
                            {m.workflow_rerun_btn()}
                          </Button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </article>
            )
          })}
        </div>
      )}
      <Button className="w-fit" variant="outline" size="sm" onClick={() => void query.refetch()}>
        {m.workflow_refresh_btn()}
      </Button>
    </section>
  )
}

/** Trigger changes use an explicit settings revision and the existing confirmed mutation flow. */
function WorkflowTriggers({
  current,
  busy,
  onSave,
}: {
  current?: { version: number; daily: boolean; issueClosed: boolean; nextAt: number | null }
  busy: boolean
  onSave: (values: { expectedVersion: number; daily: boolean; issueClosed: boolean }) => void
}) {
  const [daily, setDaily] = useState(current?.daily ?? false)
  const [issueClosed, setIssueClosed] = useState(current?.issueClosed ?? false)
  return (
    <form
      className="grid gap-2 rounded border p-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSave({ expectedVersion: current?.version ?? 0, daily, issueClosed })
      }}
    >
      <h4>{m.workflow_triggers()}</h4>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={daily}
          disabled={busy}
          onChange={(event) => setDaily(event.target.checked)}
        />
        {m.workflow_trigger_daily()}
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={issueClosed}
          disabled={busy}
          onChange={(event) => setIssueClosed(event.target.checked)}
        />
        {m.workflow_trigger_closed()}
      </label>
      {current?.nextAt != null && (
        <p className="text-xs text-muted-foreground">
          {m.workflow_next_slot({ time: formatDateTime(current.nextAt) })}
        </p>
      )}
      <Button type="submit" size="sm" variant="outline" disabled={busy}>
        {m.save_workflow_triggers()}
      </Button>
    </form>
  )
}
