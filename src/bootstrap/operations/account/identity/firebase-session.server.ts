/** @publicHttpRoute /api/firebase-session */
import {
  firebaseSessionPrincipal as principal,
  manageFirebaseSession as manage,
} from '../../../../infrastructure/integrations/firebase/admin/auth/session-http.server.ts'
import { readIdentityProfile } from '../../../../infrastructure/persistence/account/firestore/line-identity.server.ts'

export const firebaseSessionPrincipal = (request: Request) =>
  principal(request, readIdentityProfile)
export const manageFirebaseSession = (request: Request) => manage(request, readIdentityProfile)
