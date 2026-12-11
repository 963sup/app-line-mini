import { createFileRoute } from '@tanstack/react-router'
import { ConversationToolsPage } from '../../../../app/pages/tools/conversation-tools-page'
export const Route = createFileRoute('/_mini-app/tools/calendar')({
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
    <ConversationToolsPage
      view="calendar"
      repositoryScope={
        workspace && repository ? { ownerId: workspace, repositoryId: repository } : undefined
      }
    />
  )
}
