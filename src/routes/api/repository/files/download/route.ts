import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../handlers/resource/information/file/download-file.http.server.ts'

export const Route = createFileRoute('/api/repository/files/download')({
  server: { handlers: { GET } },
})
