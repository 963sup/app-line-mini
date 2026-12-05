import { createFileRoute } from '@tanstack/react-router'
import { postCreateProject } from '../../../contexts/project/composition/create-project.server'

export const Route = createFileRoute('/api/project/create-project')({
  server: { handlers: { POST: postCreateProject } },
})
