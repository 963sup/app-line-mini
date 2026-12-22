import { RepositoryTargetLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkTool } from '../../../widgets/confirmed-work/confirmed-work-public.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export const Route = createFileRoute('/_mini-app/reminders')({
  component: RemindersRoute,
})

function RemindersRoute() {
  const session = useMiniAppContext()
  return (
    <ConfirmedWorkTool
      scope={
        session && {
          subject: session.account.id,
          owners: session.resourceOwners,
          selectedOwnerId: session.selected?.id,
        }
      }
      view="reminders"
      renderReminderSource={(row) =>
        row.target.kind === 'milestone' ? (
          <RepositoryTargetLink
            to="/repositories/$ownerId/$repositoryId/milestones"
            params={{ ownerId: row.source.ownerId, repositoryId: row.target.repositoryId }}
          >
            {row.source.title}
          </RepositoryTargetLink>
        ) : (
          <Link
            to="/projects/$ownerId/$projectNumber"
            params={{ ownerId: row.source.ownerId, projectNumber: String(row.source.number) }}
          >
            {row.source.title}
          </Link>
        )
      }
    />
  )
}
