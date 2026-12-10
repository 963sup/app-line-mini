import { createFileRoute } from '@tanstack/react-router'
import { ConversationToolsPage } from '../../../../app/pages/tools/conversation-tools-page'
export const Route = createFileRoute('/_mini-app/tools/attachments')({
  component: () => <ConversationToolsPage view="attachments" />,
})
