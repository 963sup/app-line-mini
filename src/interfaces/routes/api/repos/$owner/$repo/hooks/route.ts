import { createFileRoute } from '@tanstack/react-router'
import {
  createHook,
  listHooks,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/hooks')({
  server: { handlers: { GET: listHooks, POST: createHook } },
})
