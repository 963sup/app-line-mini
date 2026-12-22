import { createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkTool } from '../../../widgets/confirmed-work/confirmed-work-public.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

export const Route = createFileRoute('/_mini-app/announcements')({
  component: AnnouncementsRoute,
})

function AnnouncementsRoute() {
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
      view="announcements"
    />
  )
}
