import { createFileRoute } from '@tanstack/react-router'

async function handle({ request }: { request: Request }) {
  const { manageFirebaseSession } =
    await import('../../../bootstrap/operations/account/identity/firebase-session.server')
  return manageFirebaseSession(request)
}

export const Route = createFileRoute('/api/firebase-session')({
  server: { handlers: { POST: handle, DELETE: handle } },
})
