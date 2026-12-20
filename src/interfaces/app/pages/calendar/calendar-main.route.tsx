import { createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkPage } from '../repository/conversation/repository-confirmed-work.page'

export const Route = createFileRoute('/_mini-app/calendar')({
  validateSearch: (search): { repository?: string } => ({
    repository:
      typeof search.repository === 'string' &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(search.repository)
        ? search.repository
        : undefined,
  }),
  component: CalendarRoute,
})

function CalendarRoute() {
  const { workspace, repository } = Route.useSearch()
  return (
    <ConfirmedWorkPage
      view="calendar"
      repositoryScope={
        workspace && repository ? { ownerId: workspace, repositoryId: repository } : undefined
      }
    />
  )
}
