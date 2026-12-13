import * as msg from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { buttonVariants } from '@/shadcn/components/ui/button'
import { isInsightSection } from '../../-insight-sections'
import { insightLabels } from '../../-insight-labels'
import { RepositoryInsightsPage } from '../../../../../../../app/pages/repository/insights-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/insights/$section',
)({
  validateSearch: (input: Record<string, unknown>): { weeks?: 4 | 12 | 52 } => ({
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
  return (
    <RepositoryInsightsPage
      title={insightLabels[Route.useLoaderData()]()}
      weeks={weeks}
      periodLinks={([4, 12, 52] as const).map((period) => (
        <Link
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
        </Link>
      ))}
      section={Route.useParams().section}
      renderRepository={(ownerId, repositoryId, label) => (
        <Link
          className="underline"
          to="/repositories/$ownerId/$repositoryId/content/files"
          params={{ ownerId, repositoryId }}
          search={{}}
        >
          {label}
        </Link>
      )}
      renderIssue={(ownerId, repositoryId, number, title) => (
        <Link
          className="underline"
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ownerId, repositoryId, issueNumber: String(number) }}
        >
          #{number} {title}
        </Link>
      )}
      renderPerson={(accountId, name) => (
        <Link
          className="font-medium text-primary hover:underline"
          to="/profile/$accountId"
          params={{ accountId }}
        >
          {name}
        </Link>
      )}
    />
  )
}
