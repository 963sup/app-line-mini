import {
  RepositoryNavLink,
  RepositoryTargetLink,
  useRepositoryNavigate,
} from '../../../layouts/repository/repository-navigation-entry.view'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { buttonVariants } from '@/interfaces/shadcn/components/ui/button'
import { isInsightSection } from '../../../layouts/repository/repository-insight-sections.model'
import { insightLabels } from '../../../layouts/repository/repository-insight-labels.model'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'
import { RepositoryInsightsPage } from './repository-insights.page'

type InsightSearch = { week?: string; day?: string; weeks?: 4 | 12 | 52 }

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/insights/$section',
)({
  // Preserve previously shared session links without treating attendance as an insight.
  beforeLoad: ({ params, location }) => {
    if (params.section === 'activity')
      throw redirect({
        to: '/repositories/$ownerId/$repositoryId/actions/activity',
        params: { ownerId: params.ownerId, repositoryId: params.repositoryId },
        search: location.search,
        hash: location.hash,
        replace: true,
      })
  },
  validateSearch: (input: Record<string, unknown>): InsightSearch => ({
    week:
      typeof input.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.week)
        ? input.week
        : undefined,
    day:
      typeof input.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.day)
        ? input.day
        : undefined,
    weeks: String(input.weeks) === '4' ? 4 : String(input.weeks) === '12' ? 12 : undefined,
  }),
  loader: ({ params: { section, ownerId } }) => {
    if (!isInsightSection(section, ownerId) || section === 'pulse') throw notFound()
    return section
  },
  component: RoutePage,
})

function RoutePage() {
  const weeks = Route.useSearch().weeks ?? 52
  const params = Route.useParams()
  const { ownerId, repositoryId } = useRepositoryPageContext()
  const { week, day } = Route.useSearch()
  const navigate = useRepositoryNavigate(Route.useNavigate())
  return (
    <RepositoryInsightsPage
      title={insightLabels[Route.useLoaderData()]()}
      renderRun={(runId, label) => (
        <RepositoryNavLink
          className="underline"
          to="/repositories/$ownerId/$repositoryId/actions/runs/$runId"
          params={{ ownerId, repositoryId, runId }}
          search={{ workflow: undefined }}
        >
          {label}
        </RepositoryNavLink>
      )}
      weeks={weeks}
      selection={{
        week,
        day,
        select: (nextWeek, nextDay) =>
          void navigate({
            search: (previous) => ({ ...previous, week: nextWeek, day: nextDay }),
            resetScroll: false,
          }),
      }}
      periodLinks={([4, 12, 52] as const).map((period) => (
        <RepositoryNavLink
          key={period}
          to="/repositories/$ownerId/$repositoryId/insights/$section"
          params={params}
          search={{ weeks: period }}
          aria-current={weeks === period ? 'true' : undefined}
          className={buttonVariants({
            variant: weeks === period ? 'secondary' : 'outline',
            size: 'sm',
          })}
        >
          {msg.weeks_count({ count: period })}
        </RepositoryNavLink>
      ))}
      section={params.section}
      renderRepository={(nextOwnerId, nextRepositoryId, label) => (
        <RepositoryTargetLink
          className="underline"
          to="/repositories/$ownerId/$repositoryId/content/documents"
          params={{ ownerId: nextOwnerId, repositoryId: nextRepositoryId }}
          search={{}}
        >
          {label}
        </RepositoryTargetLink>
      )}
      renderIssue={(nextOwnerId, nextRepositoryId, number, title) => (
        <RepositoryLink
          className="underline"
          section="issues"
          params={{ ownerId: nextOwnerId, repositoryId: nextRepositoryId, number }}
        >
          #{number} {title}
        </RepositoryLink>
      )}
      renderPerson={(accountId, name) => (
        <RepositoryNavLink
          className="font-medium text-primary hover:underline"
          to="/profile/$accountId"
          params={{ accountId }}
        >
          {name}
        </RepositoryNavLink>
      )}
    />
  )
}
