import { createFileRoute } from '@tanstack/react-router'
import { ConfirmedWorkPage } from '../repository/conversation/confirmed-work-page'

export const Route = createFileRoute('/_mini-app/tasks')({
  component: () => <ConfirmedWorkPage view="tasks" />,
})
