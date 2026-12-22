import { createFileRoute } from '@tanstack/react-router'
import { readLanguages } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/languages')({
  server: { handlers: { GET: readLanguages } },
})
