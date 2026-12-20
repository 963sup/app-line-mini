import { RepositoryTargetLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkPage } from '../../repository/conversation/repository-confirmed-work.page'

export const Route = createFileRoute('/_mini-app/reminders')({
  component: () => (
    <ConfirmedWorkPage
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
  ),
})
