import { Suspense, type ReactNode } from 'react'
import {
  ActionsUsage,
  SourceInsights,
  CommunityStandards,
  RepositoryContributors,
  RepositoryPeople,
  RepositoryVersionInsights,
} from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryInsightsPage({
  title,
  section,
  renderPerson,
  renderIssue,
  renderRepository,
  weeks,
  periodLinks,
}: {
  title: string
  weeks?: 4 | 12 | 52
  periodLinks?: ReactNode
  section: string
  renderIssue: (ownerId: string, repositoryId: string, number: number, title: string) => ReactNode
  renderPerson: (uid: string, name: string) => ReactNode
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
}) {
  const context = useRepositoryPageContext()
  const scope = {
    subject: context.subject,
    ownerId: context.ownerId,
    repositoryId: context.repositoryId,
  }
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-semibold">
        {section === 'community' ? 'Community insights' : title}
      </h2>
      {section === 'actions-usage-metrics' ? (
        <Suspense fallback={<p role="status">載入執行用量…</p>}>
          <ActionsUsage {...context} />
          <SourceInsights scope={scope} section="actions" renderIssue={renderIssue} />
        </Suspense>
      ) : section === 'community' ? (
        <Suspense fallback={<p role="status">載入社群…</p>}>
          <SourceInsights scope={scope} section="community" renderIssue={renderIssue} />
        </Suspense>
      ) : section === 'community-standards' ? (
        <Suspense fallback={<p role="status">載入規範…</p>}>
          <CommunityStandards
            scope={scope}
            description={context.description}
            browse={renderRepository(
              scope.ownerId,
              scope.repositoryId,
              'Manage versioned documents',
            )}
          />
        </Suspense>
      ) : section === 'traffic' ||
        section === 'dependency' ||
        section === 'actions-performance-metrics' ? (
        <Suspense fallback={<p role="status">載入洞察…</p>}>
          <SourceInsights
            scope={scope}
            section={section === 'actions-performance-metrics' ? 'actions' : section}
            performance={section === 'actions-performance-metrics'}
            renderIssue={renderIssue}
          />
        </Suspense>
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
            weeks={weeks}
            periodLinks={periodLinks}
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
            weeks={weeks}
            periodLinks={periodLinks}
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
