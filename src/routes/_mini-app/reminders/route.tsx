import { createFileRoute, Link } from '@tanstack/react-router'
import { ConversationToolsPage } from '../../../app/pages/tools/conversation-tools-page'
export const Route = createFileRoute('/_mini-app/reminders')({
  component: () => (
    <ConversationToolsPage
      view="reminders"
      renderReminderSource={(row) =>
        row.target.kind === 'milestone' ? (
          <Link
            to="/repositories/$ownerId/$repositoryId/milestones"
            params={{ ownerId: row.source.ownerId, repositoryId: row.target.repositoryId }}
          >
            {row.source.title}
          </Link>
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
