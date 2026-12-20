import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../../contexts/operations/adapters/inbound/http/resource/information/file/download-file.http.server.ts'

export const Route = createFileRoute('/api/repository/files/download')({
  server: { handlers: { GET } },
})
