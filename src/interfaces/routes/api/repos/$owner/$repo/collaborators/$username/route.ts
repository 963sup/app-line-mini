import { createFileRoute } from '@tanstack/react-router'
import {
  addCollaborator,
  checkCollaborator,
  removeCollaborator,
} from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/access/remove-collaborator.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/collaborators/$username')({
  server: {
    handlers: { GET: checkCollaborator, PUT: addCollaborator, DELETE: removeCollaborator },
  },
})
