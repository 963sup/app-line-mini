/** @publicServerContract */
import {
  lineEnrollment,
  readRegisteredLineBinding,
} from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-line-identity.server.ts'
import { readIdentityProfile } from '../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts'
import { firebaseSessionPrincipal } from './identity/account-firebase-session.server.ts'
import type { LineIdentity } from '../../../contexts/governance/contracts/iam-public.api.ts'

import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  registerVerifiedLineIdentity as enroll,
  registeredLineIdentity,
} from '../../../contexts/governance/contracts/iam-application.api.ts'
import {
  createFirebaseCustomToken,
  ensureFirebaseUser,
  isFirebaseUserEnabled,
  verifyFirebaseIdToken,
} from '../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'

/** 查明是否可開始新註冊，避免將停用或衝突視為新身分。 */
export const registeredBindingState = readRegisteredLineBinding

const registered = registeredLineIdentity({
  binding: readRegisteredLineBinding,
  profile: readIdentityProfile,
  enabled: isFirebaseUserEnabled,
  customToken: createFirebaseCustomToken,
  verifyIdToken: verifyFirebaseIdToken,
})
export const tokenForBoundUid = registered.tokenForBoundUid
export const lineIdentity: LineIdentity = {
  firebaseSessionPrincipal,
  ...registered,
  async registerVerifiedLineIdentity(channelId, subject, displayName, referredBy) {
    return enroll(
      { displayName, referredBy },
      {
        work: firestoreUnitOfWork(),
        enrollment: lineEnrollment(channelId, subject),
        ensureUser: ensureFirebaseUser,
      },
    )
  },
}
