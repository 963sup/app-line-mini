/** @publicServerContract */
import {
  readRegisteredLineBinding,
  readIdentityProfile,
  registerVerifiedLineIdentity,
} from '../../../infrastructure/persistence/account/firestore/line-identity.server.ts'
import { firebaseSessionPrincipal } from './identity/firebase-session.server.ts'
import type { LineIdentity } from '../../../contexts/account/contracts/index.ts'

import { registeredLineIdentity } from '../../../contexts/account/contracts/application.ts'
import {
  createFirebaseCustomToken,
  isFirebaseUserEnabled,
  verifyFirebaseIdToken,
} from '../../../infrastructure/integrations/firebase/admin/auth/identity.server.ts'

/** 查明是否可開始新註冊，避免將停用或衝突視為新身分。 */
export const registeredBindingState = readRegisteredLineBinding

export const lineIdentity: LineIdentity = {
  firebaseSessionPrincipal,
  ...registeredLineIdentity({
    binding: readRegisteredLineBinding,
    profile: readIdentityProfile,
    enabled: isFirebaseUserEnabled,
    customToken: createFirebaseCustomToken,
    verifyIdToken: verifyFirebaseIdToken,
  }),
  registerVerifiedLineIdentity,
}
