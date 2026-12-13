import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import {
  summarizeVersionPulse,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'
import { failureText } from '@/app/feedback/failure-text'

/** Compose the authorized version projection with the existing issue Pulse period. */
export function VersionPulse({
  scope,
  from,
  until,
}: {
  scope: VersionScope
  from: number
  until: number
}) {
  const query = useQuery(versionOptions(scope))
  if (query.isPending) return <p role="status">{m.loading_version_activity()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const view = query.data
  if (!view.defaultBranch)
    return <p className="text-sm text-muted-foreground">{m.versions_not_initialized()}</p>
  const stats = summarizeVersionPulse(
    view.commits,
    view.pulls.map((p) => p.request),
    scope.repositoryId,
    { from, until },
  )
  return (
    <section aria-label={m.version_activity_summary()} className="grid gap-3 ui-panel-spacious">
      <h3 className="font-semibold">{m.version_activity_summary()}</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          [m.commits_nav(), stats.commits],
          ['Commit contributors', stats.contributors],
          ['Opened pull requests', stats.opened],
          ['Merged pull requests', stats.merged],
          ['Closed without merge', stats.closed],
        ].map(([label, count]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">{m.version_pulse_description()}</p>
    </section>
  )
}
