import { createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkPage } from '../conversation/repository-confirmed-work.page'

export const Route = createFileRoute('/_mini-app/announcements')({
  component: () => <ConfirmedWorkPage view="announcements" />,
})
