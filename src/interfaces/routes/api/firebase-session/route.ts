import { createFileRoute } from '@tanstack/react-router'

import { manageFirebaseSession } from '../../../../contexts/governance/adapters/inbound/http/iam/identity/firebase-session.http.server.ts'

function handleFirebaseSession({ request }: { request: Request }) {
  return manageFirebaseSession(request)
}

export const Route = createFileRoute('/api/firebase-session')({
  server: { handlers: { POST: handleFirebaseSession, DELETE: handleFirebaseSession } },
})
