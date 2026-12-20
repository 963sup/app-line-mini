import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/firebase-token')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { exchangeLineToken } =
          await import('../../../../bootstrap/operations/line-identity/line-identity-line-firebase-token.server')
        return exchangeLineToken(request)
      },
    },
  },
})
