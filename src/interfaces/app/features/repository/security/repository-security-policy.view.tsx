import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { publicFailureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { securityPolicies } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type { VersionScope } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { useVersions } from '../version-control/repository-version-queries.model'

/** Read only the authorized default branch. Presence says nothing about policy quality. */
export function SecurityPolicy({
  scope,
  overview,
  openPolicy,
  openDocuments,
}: {
  scope: VersionScope
  overview: boolean
  openPolicy: (viewOnly: boolean) => ReactNode
  openDocuments: (branch?: string) => ReactNode
}) {
  const query = useVersions(scope)
  if (query.isPending) return <p role="status">{m.loading_version_control()}</p>
  if (query.isError)
    return (
      <ReadFailure
        message={publicFailureText(query.error, m.security_read_error())}
        onRetry={() => void query.refetch()}
      />
    )
  const view = query.data
  const branch = view.branches.find((item) => item.name === view.defaultBranch)
  const head = view.commits.find((commit) => commit.id === branch?.headCommitId)
  const policies = securityPolicies(head)
  const present = policies.length > 0
  if (overview)
    return (
      <>
        <div className="min-w-0">
          <h3 className="font-semibold">
            {m.insight_standards_security()} ·{' '}
            <span
              className={
                present
                  ? 'font-medium text-emerald-700 dark:text-emerald-400'
                  : 'font-normal text-muted-foreground'
              }
            >
              {present ? m.already_exists() : m.not_created()}
            </span>
          </h3>
          <p className="mt-1 text-muted-foreground">{m.security_policy_help()}</p>
        </div>
        {openPolicy(present || !view.canWrite || Boolean(branch?.protected))}
      </>
    )
  return (
    <div className="grid min-w-0 justify-items-start gap-4">
      {present ? (
        policies.map((policy) => (
          <article key={policy.name} className="w-full min-w-0 ui-panel-spacious">
            <h3 className="font-semibold">{policy.name}</h3>
            <p className="mt-3 text-sm whitespace-pre-wrap wrap-anywhere">{policy.content}</p>
          </article>
        ))
      ) : (
        <div className="grid gap-2 text-sm">
          <p>{m.security_policy_empty()}</p>
          {view.canWrite && !branch?.protected && (
            <p className="text-muted-foreground">{m.security_policy_create()}</p>
          )}
        </div>
      )}
      {openDocuments(branch?.name)}
    </div>
  )
}
