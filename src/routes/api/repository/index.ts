import { createFileRoute } from '@tanstack/react-router'
import { repositories } from '../../../contexts/repository/composition/repositories.server'

export const Route = createFileRoute('/api/repository/')({
  server: { handlers: { GET: repositories, POST: repositories } },
})
