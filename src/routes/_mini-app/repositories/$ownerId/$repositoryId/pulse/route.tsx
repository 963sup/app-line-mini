import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryPulsePage } from '../../../../../../app/pages/repository/pulse-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/pulse')({
  validateSearch: (input: Record<string, unknown>): { days?: 7 | 30 } => ({
    days: String(input.days) === '30' ? 30 : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const days = Route.useSearch().days ?? 7
  const params = Route.useParams()
  return (
    <RepositoryPulsePage
      days={days}
      periodLinks={([7, 30] as const).map((period) => (
        <Link
          key={period}
          to="/repositories/$ownerId/$repositoryId/pulse"
          params={params}
          search={{ days: period }}
          aria-current={days === period ? 'true' : undefined}
          className={
            days === period
              ? 'rounded border bg-muted px-3 py-1 font-semibold'
              : 'rounded border px-3 py-1'
          }
        >
          近 {period} 天
        </Link>
      ))}
      renderIssue={(number) => (
        <Link
          className="underline"
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ...params, issueNumber: String(number) }}
        >
          Issue #{number}
        </Link>
      )}
    />
  )
}
