import { sessionValue } from '../../../../contexts/governance/adapters/inbound/http/http-principal.server.ts'
import {
  createFirebaseSessionCookie,
  revokeFirebaseSessions,
  verifyFirebaseIdToken,
  verifyFirebaseSessionCookie,
} from '../../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'

import { sessionIdentity } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { readIdentityProfile } from '../../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts'

const identity = sessionIdentity(readIdentityProfile)

/** Resolve a session against current IAM eligibility on every request. */
export async function firebaseSessionPrincipal(request: Request) {
  const value = sessionValue(request)
  if (!value) return undefined
  return identity.principal(await verifyFirebaseSessionCookie(value))
}

/** Supply only the session decisions and provider operations used by HTTP. */
export const session = {
  identity,
  createFirebaseSessionCookie,
  revokeFirebaseSessions,
  verifyFirebaseIdToken,
  verifyFirebaseSessionCookie,
}
