import { createFileRoute } from '@tanstack/react-router'
import { ConversationToolsPage } from '../../../../pages/tools/conversation-tools-page'
export const Route = createFileRoute('/_mini-app/tools/announcements')({
  component: () => <ConversationToolsPage view="announcements" />,
})
