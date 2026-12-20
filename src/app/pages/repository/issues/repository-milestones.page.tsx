import { createFileRoute } from '@tanstack/react-router'
import { SourceReminderDisclosure } from '../../../features/account/reminder/account-reminder.entry'
import { Suspense } from 'react'
import { RepositoryMilestones } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

function RepositoryMilestonesPage() {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryMilestones
      scope={{ subject, repositoryId }}
      canWrite={canManage && !archived}
      renderReminder={(milestone) =>
        !archived && (
          <Suspense fallback={null}>
            <SourceReminderDisclosure
              subject={subject}
              target={{ kind: 'milestone', repositoryId, milestoneId: milestone.id }}
            />
          </Suspense>
        )
      }
    />
  )
}

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/milestones')({
  component: RepositoryMilestonesPage,
})
