import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { communityStandards } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { VersionScope } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { useVersions } from '../version-control/repository-version-queries.model'
import { CheckCircle2, Circle } from 'lucide-react'
import type { ReactNode } from 'react'

/** Renders the source checklist as a shared resource list. */
export function CommunityStandards({
  scope,
  description,
  browse,
}: {
  scope: VersionScope
  description?: string
  browse: ReactNode
}) {
  const query = useVersions(scope)
  if (query.isPending) return <p role="status">{m.loading_standards()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  const view = query.data
  const head = view.branches.find((b) => b.name === view.defaultBranch)
  const commit = view.commits.find((c) => c.id === head?.headCommitId)
  const standards = communityStandards(commit, description)
  const rows = standards.filter((r) => r.name !== 'Accessibility')
  const accessibility = standards.find((r) => r.name === 'Accessibility')
  const completed = rows.filter((row) => row.present).length
  return (
    <section className="grid gap-3">
      <p className="text-sm text-muted-foreground">{m.community_standards_scope()}</p>
      <p className="text-sm font-medium">
        {completed} / {rows.length} {m.already_exists()}
      </p>
      <progress
        aria-label={m.already_exists()}
        value={completed}
        max={rows.length}
        className="h-2 w-full accent-emerald-600"
      />
      <ul className="resource-list">
        {rows.map((row) => (
          <li key={row.name} className="resource-list-row flex items-center gap-2 text-sm">
            {row.present ? (
              <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Circle className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
            <span className="flex-1">{standardLabel(row.name)}</span>
            <span>
              {row.present
                ? m.already_exists()
                : commit || row.name === 'Description'
                  ? m.not_created()
                  : m.not_initialized()}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-2 ui-panel text-sm">
        <span>ACCESSIBILITY.md</span>
        <span>
          {accessibility?.present
            ? m.already_exists()
            : commit
              ? m.not_created()
              : m.not_initialized()}
        </span>
      </p>
      {browse}
    </section>
  )
}

function standardLabel(name: string) {
  const labels: Record<string, () => string> = {
    Description: m.description,
    'Code of conduct': m.insight_standards_conduct,
    Contributing: m.insight_standards_contributing,
    License: m.insight_standards_license,
    'Security policy': m.insight_standards_security,
    'Issue template': m.issue_template,
    'Pull request template': m.insight_standards_pr_template,
  }
  return Object.hasOwn(labels, name) ? labels[name]() : name
}
