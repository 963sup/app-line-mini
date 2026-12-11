import { Suspense, type ReactNode } from 'react'
import {
  ActionsUsage,
  CommunityInsights,
  RepositoryContributors,
  RepositoryPeople,
  RepositoryVersionInsights,
} from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryInsightsPage({
  title,
  section,
  renderPerson,
  renderRepository,
}: {
  title: string
  section: string
  renderPerson: (uid: string, name: string) => ReactNode
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
}) {
  const context = useRepositoryPageContext()
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-semibold">
        {section === 'community' ? 'Community insights' : title}
      </h2>
      {section === 'actions-usage-metrics' ? (
        <ActionsUsage {...context} />
      ) : section === 'community' ? (
        <CommunityInsights />
      ) : section === 'people' ? (
        context.ownerSettings || context.collaborationRole === 'admin' ? (
          <RepositoryPeople
            key={JSON.stringify([context.subject, context.ownerId, context.repositoryId])}
            {...context}
            renderPerson={renderPerson}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Only repository administrators can view this list.
          </p>
        )
      ) : section === 'contributors' ? (
        <Suspense fallback={<p role="status">載入貢獻者…</p>}>
          <RepositoryContributors {...context} />
          <RepositoryVersionInsights
            scope={{
              subject: context.subject,
              ownerId: context.ownerId,
              repositoryId: context.repositoryId,
            }}
            section={section}
            renderPerson={renderPerson}
            renderRepository={renderRepository}
          />
        </Suspense>
      ) : ['commits', 'frequency', 'network', 'forks'].includes(section) ? (
        <Suspense fallback={<p role="status">載入版本歷史…</p>}>
          <RepositoryVersionInsights
            scope={{
              subject: context.subject,
              ownerId: context.ownerId,
              repositoryId: context.repositoryId,
            }}
            section={section}
            renderPerson={renderPerson}
            renderRepository={renderRepository}
          />
        </Suspense>
      ) : (
        <p className="text-sm text-muted-foreground">此洞察功能開發中。</p>
      )}
    </div>
  )
}
