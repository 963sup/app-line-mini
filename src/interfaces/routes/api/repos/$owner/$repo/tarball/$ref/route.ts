import { createFileRoute } from '@tanstack/react-router'
import { readTarArchive } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/tarball/$ref')({
  server: { handlers: { GET: readTarArchive } },
})
