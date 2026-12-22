import { createFileRoute } from '@tanstack/react-router'
import {
  deleteUserItem,
  readUserItem,
  updateUserItem,
} from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/project/project/named-projects.http.server.ts'

export const Route = createFileRoute(
  '/api/users/$username/projectsV2/$project_number/items/$item_id',
)({ server: { handlers: { PATCH: updateUserItem, GET: readUserItem, DELETE: deleteUserItem } } })
