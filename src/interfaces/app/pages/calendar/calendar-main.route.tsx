import { createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkTool } from '../../widgets/confirmed-work/confirmed-work-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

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
  const session = useMiniAppContext()
  const { workspace, repository } = Route.useSearch()
  return (
    <ConfirmedWorkTool
      scope={
        session && {
          subject: session.account.id,
          owners: session.resourceOwners,
          selectedOwnerId: session.selected?.id,
        }
      }
      view="calendar"
      repositoryScope={
        workspace && repository ? { ownerId: workspace, repositoryId: repository } : undefined
      }
    />
  )
}
