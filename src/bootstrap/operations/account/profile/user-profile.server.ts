import type { Principal } from '../principal.server.ts'
import { changeUserProfile as changeProfile } from '../../../../contexts/governance/iam/contracts/application.ts'
import type { ProfileChange } from '../../../../contexts/governance/iam/contracts/application.ts'
import {
  renameFirestoreProfile,
  writeFirestoreInterfaceLocale,
  writeFirestoreProfileStatus,
} from '../../../dependencies/account/firestore/profile.server.ts'
import { removeFirestoreProfile } from '../identity-deletion.server.ts'

export function changeUserProfile({ subject }: Principal, command: ProfileChange) {
  return changeProfile(subject, command, {
    locale: writeFirestoreInterfaceLocale,
    status: writeFirestoreProfileStatus,
    rename: renameFirestoreProfile,
    remove: removeFirestoreProfile,
  })
}
