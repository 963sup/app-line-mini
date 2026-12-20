/** @publicHttpRoute /api/firebase-session */
import {
  manageFirebaseSession as manage,
  firebaseSessionPrincipal as principal,
} from '../../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-session-http.server.ts'
import { sessionIdentity } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { readIdentityProfile } from '../../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'

const identity = sessionIdentity(readIdentityProfile)

export const firebaseSessionPrincipal = (request: Request) => principal(request, identity)
export const manageFirebaseSession = (request: Request) => manage(request, identity)
