import { createFileRoute } from '@tanstack/react-router'
import {
  readProperties,
  setProperties,
} from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/properties/values')({
  server: { handlers: { GET: readProperties, PATCH: setProperties } },
})
