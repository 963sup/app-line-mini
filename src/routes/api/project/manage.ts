import { createFileRoute } from '@tanstack/react-router'
import { manageProject } from '../../../contexts/project/composition/manage-project.server'

export const Route = createFileRoute('/api/project/manage')({
  server: { handlers: { POST: manageProject } },
})
