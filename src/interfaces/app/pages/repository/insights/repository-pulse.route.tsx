import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { buttonVariants } from '@/interfaces/shadcn/components/ui/button'
import { RepositoryPulse } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/pulse')({
  validateSearch: (input: Record<string, unknown>): { days?: 7 | 30 } => ({
    days: String(input.days) === '30' ? 30 : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const days = Route.useSearch().days ?? 7
  const params = Route.useParams()
  const scope = useRepositoryPageContext()
  return (
    <RepositoryPulse
      {...scope}
      days={days}
      periodLinks={([7, 30] as const).map((period) => (
        <RepositoryNavLink
          key={period}
          to="/repositories/$ownerId/$repositoryId/pulse"
          params={params}
          search={{ days: period }}
          aria-current={days === period ? 'true' : undefined}
          className={buttonVariants({
            variant: days === period ? 'secondary' : 'outline',
            size: 'sm',
          })}
        >
          {msg.recent_period_days({ count: period })}
        </RepositoryNavLink>
      ))}
      renderPull={(number, title) => (
        <RepositoryLink className="underline" section="pulls" params={{ ...params, number }}>
          #{number} {title}
        </RepositoryLink>
      )}
      renderIssue={(number) => (
        <RepositoryLink className="underline" section="issues" params={{ ...params, number }}>
          Issue #{number}
        </RepositoryLink>
      )}
    />
  )
}
