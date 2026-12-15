import { useWorkflowRuns } from './use-workflow-runs'
import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { repositoryKeys } from '../query-keys'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { failureText } from '@/app/feedback/failure-text'
import { Button } from '@/shadcn/components/ui/button'
import {
  findWorkflow,
  hasBranchHead,
  repositoryAutomations,
  snapshotWorkflow,
} from '../../../../contexts/repository/contracts/client'
import type { WorkflowCommand, WorkflowId } from '../../../../contexts/repository/contracts/client'
import { useSourceUpdates } from '../live'
import { useVersions } from '../version-control/version-queries'
import { run as readWorkflow } from '../../../../routes/functions/repository/actions/read-manual-workflow.functions'
import { manageWorkflow } from './workflow-client'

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
      key={JSON.stringify([props.subject, props.ownerId, props.repositoryId])}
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
  const prefix = [...repositoryKeys.actions(subject, ownerId), repositoryId]
  const query = useWorkflowRuns(subject, ownerId, repositoryId, runId, workflow)
  const settingsKey = [...prefix, 'workflow']
  useSourceUpdates(subject, [{ channel: 'actions', id: repositoryId }], settingsKey)
  const settings = useQuery({
    queryKey: settingsKey,
    queryFn: async ({ signal }) => {
      const result = await readWorkflow({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const versions = useVersions(scope, !runId)
  const [selected, setSelected] = useState('')
  const branch = versions.data?.branches
    .filter(hasBranchHead)
    .find((b) => b.name === (selected || versions.data.defaultBranch))
  const mutation = useMutation({
    mutationFn: (data: WorkflowCommand) => manageWorkflow({ data }),
    onSuccess: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: prefix }),
        cache.invalidateQueries({
          queryKey: repositoryKeys.insight(subject, ownerId, repositoryId, 'actions'),
        }),
      ]),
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
      <h2>{runId ? 'Run details' : m.actions_nav()}</h2>
      {status && <p role="status">{status}</p>}
      {mutation.isError && (
        <Button size="sm" variant="outline" onClick={() => mutation.mutate(mutation.variables)}>
          {m.retry_original_request()}
        </Button>
      )}
      {!runId && (!workflow || workflow === snapshotWorkflow) && (
        <article className="grid gap-2 ui-panel">
          <h3 className="font-semibold">{m.snapshot_inventory_nav()}</h3>
          <p className="text-sm text-muted-foreground">
            Read a pinned branch snapshot and produce an actual document inventory. No arbitrary
            code execution.
          </p>
          {settings.isError ? (
            <p role="alert">{failureText(settings.error)}</p>
          ) : settings.isPending ? (
            <p role="status">{m.loading_workflow()}</p>
          ) : (
            <>
              <p>{settings.data.enabled ? 'Enabled' : 'Disabled'}</p>
              {settings.data.canManage && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-fit"
                  disabled={busy}
                  onClick={() => send({ action: settings.data.enabled ? 'disable' : 'enable' })}
                >
                  {settings.data.enabled ? 'Disable workflow' : 'Enable workflow'}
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
                  {branch ? (
                    <label className="grid gap-1 text-sm">
                      Workflow branch
                      <NativeSelect
                        className="w-full max-w-full"
                        value={branch.name}
                        onChange={(e) => setSelected(e.target.value)}
                      >
                        {versions.data!.branches.filter(hasBranchHead).map((b) => (
                          <NativeSelectOption key={b.name}>{b.name}</NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </label>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Initialize versioned data in Content before dispatching.
                    </p>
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
                      Run workflow
                    </Button>
                  )}
                </>
              )}
            </>
          )}
        </article>
      )}
      {!workflow && !runId && query.isSuccess && <RelatedAutomations />}
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : !query.data ? (
        <p role="status">{m.loading()}</p>
      ) : !query.data.length ? (
        <p role="status" className="text-sm text-muted-foreground">
          {m.no_runs()}
        </p>
      ) : (
        <div className={runId ? 'grid gap-2' : 'resource-list'}>
          {query.data.map((run) => (
            <article
              key={run.trigger.id}
              className={runId ? 'grid gap-2 ui-panel' : 'grid gap-2 resource-list-row'}
            >
              <h3 className="font-medium">
                {findWorkflow(run.workflow)?.name ?? run.workflow} · v{run.workflowVersion}
              </h3>
              {!runId &&
                renderRun?.(
                  run.trigger.id,
                  formatDateTime(run.trigger.occurredAt) + ' · ' + (run.conclusion ?? 'queued'),
                )}
              {runId && (
                <>
                  <p>
                    {m.trigger_event()}
                    {run.trigger.type}
                  </p>
                  <p>
                    {formatDateTime(run.trigger.occurredAt)} · {run.conclusion ?? 'queued'}
                  </p>

                  <p className="break-all text-sm">
                    {run.trigger.ref} · {run.trigger.commitId}
                  </p>
                  <h4 className="font-semibold">Attempts / Jobs</h4>
                  <ol className="grid gap-2">
                    {run.attempts.map((attempt) => (
                      <li key={attempt.number} className="ui-panel grid gap-1 text-sm">
                        <strong>
                          Attempt {attempt.number} · {attempt.conclusion ?? attempt.status}
                        </strong>
                        <p>Job: Snapshot inventory · Step: Read pinned snapshot</p>
                        {attempt.startedAt !== undefined && attempt.completedAt !== undefined && (
                          <p>{Math.max(0, attempt.completedAt - attempt.startedAt)} ms</p>
                        )}
                        {attempt.log && <p>Log: {attempt.log}</p>}
                        {attempt.artifact && (
                          <details>
                            <summary>Artifact: inventory.json</summary>
                            <pre className="whitespace-pre-wrap break-all">
                              {JSON.stringify(attempt.artifact, null, 2)}
                            </pre>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const url = URL.createObjectURL(
                                  new Blob([JSON.stringify(attempt.artifact, null, 2)], {
                                    type: 'application/json',
                                  }),
                                )
                                const a = document.createElement('a')
                                a.href = url
                                a.download = 'inventory.json'
                                a.click()
                                setTimeout(() => URL.revokeObjectURL(url), 1000)
                              }}
                            >
                              Download artifact
                            </Button>
                          </details>
                        )}
                      </li>
                    ))}
                  </ol>
                  {settings.data?.canRun && run.attempts.length > 0 && (
                    <div className="flex flex-wrap gap-2">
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
                          Cancel workflow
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
                          Re-run workflow
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </article>
          ))}
        </div>
      )}
      <Button className="w-fit" variant="outline" size="sm" onClick={() => void query.refetch()}>
        Refresh runs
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

function RelatedAutomations() {
  const labels = {
    issue: m.repository_automation_issue,
    discussion: m.repository_automation_discussion,
    pull: m.repository_automation_pull,
    assignment: m.repository_automation_assignment,
    mention: m.repository_automation_mention,
    line: m.repository_automation_line,
    achievement: m.repository_automation_achievement,
    checkout: m.repository_automation_checkout,
    milestone: m.repository_automation_milestone,
  } satisfies Record<(typeof repositoryAutomations)[number]['id'], () => string>
  return (
    <details className="ui-panel">
      <summary className="cursor-pointer font-semibold">
        {m.repository_automation_title()} ({repositoryAutomations.length})
      </summary>
      <p className="mt-2 text-sm text-muted-foreground">{m.repository_automation_note()}</p>
      <ul className="mt-2 grid gap-2 text-sm">
        {repositoryAutomations.map(({ id }) => (
          <li key={id}>{labels[id]()}</li>
        ))}
      </ul>
    </details>
  )
}
