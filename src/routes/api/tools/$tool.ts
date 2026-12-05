import { createFileRoute } from '@tanstack/react-router'
import { serveToolRequest } from '../../../composition/tool-http.server'

export const Route = createFileRoute('/api/tools/$tool')({
  server: {
    handlers: {
      GET: ({ request, params }) => serveToolRequest(request, params.tool),
      POST: ({ request, params }) => serveToolRequest(request, params.tool),
    },
  },
})
