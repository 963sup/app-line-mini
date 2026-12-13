import * as m from '@/app/i18n/generated/messages.js'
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
        {section === 'community' ? m.community_insights_nav() : title}
      </h2>
      {section === 'actions-usage-metrics' ? (
        <Suspense fallback={<p role="status">{m.loading_usage()}</p>}>
          <ActionsUsage {...context} />
          <SourceInsights scope={scope} section="actions" renderIssue={renderIssue} />
        </Suspense>
      ) : section === 'community' ? (
        <Suspense fallback={<p role="status">{m.loading_community()}</p>}>
          <SourceInsights scope={scope} section="community" renderIssue={renderIssue} />
        </Suspense>
      ) : section === 'community-standards' ? (
        <Suspense fallback={<p role="status">{m.loading_standards()}</p>}>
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
        <Suspense fallback={<p role="status">{m.loading_insights()}</p>}>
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
        <Suspense fallback={<p role="status">{m.loading_contributors()}</p>}>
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
        <Suspense fallback={<p role="status">{m.loading_version_history()}</p>}>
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
        <p className="text-sm text-muted-foreground">{m.insight_in_development()}</p>
      )}
    </div>
  )
}
