import { createFileRoute } from '@tanstack/react-router'
import { ChatImport } from '../../../features/conversation/conversation-public.entry'

export const Route = createFileRoute('/_mini-app/chat-import')({ component: ChatImport })
