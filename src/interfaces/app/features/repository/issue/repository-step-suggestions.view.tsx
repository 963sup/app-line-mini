import { historySteps } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { issueListOptions } from '../sources/repository-issue-requests.model'
import { labelOptions } from '../label/repository-labels.view'
import { useVersions } from '../version-control/repository-version-queries.model'
import { useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import type {
  Issue,
  VersionScope,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/version-control/suggest-steps.functions'
import { useRepository } from '../repository-use-repository.model'

const kinds = {
  work: m.steps_work,
  mixed: m.steps_mixed,
  cost: m.steps_cost,
  attribute: m.steps_attribute,
  unknown: m.graph_unknown,
}

/** Only an explicit click submits a source locator. Adoption edits this draft, never the document. */
export function StepSuggestions({
  scope,
  source,
  disabled,
  adopt,
  renderHistory,
}: {
  scope: VersionScope
  source: NonNullable<Issue['sourceBlock']>
  disabled: boolean
  renderHistory?: (number: number) => ReactNode
  adopt: (step: string) => void
}) {
  const [requested, request] = useState(false)
  const versions = useVersions(scope, false)
  const { useView, useCommand } = useRepository()
  const issues = useView('issues', {
    ...issueListOptions(scope.subject, scope.ownerId, scope.repositoryId),
    enabled: false,
  })
  const labels = useView('labels', { ...labelOptions(scope), enabled: false })
  const pending = [versions, issues, labels].some((query) => query.fetchStatus !== 'idle')
  const suggestions =
    requested &&
    !pending &&
    versions.isSuccess &&
    versions.data.canWrite &&
    issues.isSuccess &&
    labels.isSuccess
      ? historySteps(
          scope.repositoryId,
          versions.data,
          new Set(labels.data.map((label) => label.id)),
          issues.data.issues,
          source,
        )
      : undefined
  const [removed, hide] = useState<Array<string>>([])
  const preview = useCommand('version.suggestSteps', {
    mutationFn: () => run({ data: { ...scope, ...source } }),
  })
  const result = preview.data
  const available =
    result?.status === 'ok' ? result.steps.filter((step) => !removed.includes(step)) : []
  return (
    <div className="mb-3 grid gap-2 rounded-md border p-2 text-sm">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || pending}
        onClick={() => {
          request(true)
          void Promise.all([versions.refetch(), issues.refetch(), labels.refetch()])
        }}
      >
        {m.history_steps()}
      </Button>
      {requested &&
        (pending ? (
          <p role="status">{m.loading()}</p>
        ) : !suggestions ? (
          <p role="alert">{m.steps_stale()}</p>
        ) : (
          <>
            <p role="status">{suggestions.length ? m.history_notice() : m.steps_none()}</p>
            {suggestions.map((step) => (
              <div key={step.number} className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-auto min-w-0 flex-1 whitespace-normal break-all"
                  disabled={disabled}
                  onClick={() => adopt(step.title)}
                >
                  {step.title}
                </Button>
                {renderHistory?.(step.number)}
              </div>
            ))}
          </>
        ))}
      <p className="text-xs text-muted-foreground">{m.steps_notice()}</p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || preview.isPending}
        onClick={() => {
          hide([])
          preview.mutate()
        }}
      >
        {preview.isPending ? m.steps_pending() : m.steps_action()}
      </Button>
      {result?.status === 'ok' ? (
        <>
          <p role="status">
            {kinds[result.kind]()} · {available.length ? m.steps_hint() : m.steps_none()}
          </p>
          {available.map((step) => (
            <div className="flex items-center gap-2" key={step}>
              <Button
                type="button"
                variant="secondary"
                className="h-auto min-w-0 flex-1 whitespace-normal break-all"
                disabled={disabled}
                onClick={() => adopt(step)}
              >
                {step}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => hide([...removed, step])}
              >
                {m.delete()}
              </Button>
            </div>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => preview.reset()}>
            {m.steps_discard()}
          </Button>
        </>
      ) : preview.isError || result ? (
        <p role="alert">{result?.status === 'stale' ? m.steps_stale() : m.steps_failed()}</p>
      ) : null}
    </div>
  )
}
