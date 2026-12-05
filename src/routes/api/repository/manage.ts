import { createFileRoute } from '@tanstack/react-router'
import { manageRepository } from '../../../contexts/repository/composition/manage-repository.server'

export const Route = createFileRoute('/api/repository/manage')({
  server: { handlers: { POST: manageRepository } },
})
