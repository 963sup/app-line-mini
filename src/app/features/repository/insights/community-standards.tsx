import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import {
  communityStandards,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from '../version-control/version-queries'
import { CheckCircle2, Circle } from 'lucide-react'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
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
  const query = useQuery(versionOptions(scope))
  if (query.isPending) return <p role="status">{m.loading_standards()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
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
