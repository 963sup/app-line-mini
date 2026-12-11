import { createFileRoute } from '@tanstack/react-router'
import { ChatImport } from '../../../../app/features/conversation'
export const Route = createFileRoute('/_mini-app/tools/chat-import')({ component: ChatImport })
