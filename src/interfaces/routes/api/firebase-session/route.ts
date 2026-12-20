import { createFileRoute } from '@tanstack/react-router'

async function handleFirebaseSession({ request }: { request: Request }) {
  const { manageFirebaseSession } =
    await import('../../../../bootstrap/operations/account/identity/account-firebase-session.server')
  return manageFirebaseSession(request)
}

export const Route = createFileRoute('/api/firebase-session')({
  server: { handlers: { POST: handleFirebaseSession, DELETE: handleFirebaseSession } },
})
