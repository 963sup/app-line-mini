import { createFileRoute } from '@tanstack/react-router'
import { withPrincipal } from '../../../composition/auth.server'
import { downloadDocument } from '../../../contexts/repository/composition/download-document.server'

export const Route = createFileRoute('/api/repository/document-file')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const result = await withPrincipal(
          request,
          new URL(request.url).searchParams,
          downloadDocument,
        )
        return result instanceof Response
          ? result
          : new Response(null, {
              status: result.status === 'unauthenticated' ? 401 : 403,
              headers: { 'cache-control': 'no-store' },
            })
      },
    },
  },
})
