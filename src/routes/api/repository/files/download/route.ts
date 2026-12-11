import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../handlers/repository/file/download-file.http.server.ts'

export const Route = createFileRoute('/api/repository/files/download')({
  server: { handlers: { GET } },
})
