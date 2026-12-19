import { setInterfaceLocale } from '../../../../contexts/platform/preference/contracts/application.ts'
import type { InterfaceLocaleCommand } from '../../../../contexts/platform/preference/contracts/index.ts'
import type { Principal } from '../principal.server.ts'
import { changeUserProfile as changeProfile } from '../../../../contexts/engagement/social/contracts/application.ts'
import type { ProfileChange } from '../../../../contexts/engagement/social/contracts/application.ts'
import {
  renameFirestoreProfile,
  writeFirestoreInterfaceLocale,
  writeFirestoreProfileStatus,
} from '../../../dependencies/account/firestore/profile.server.ts'
import { removeFirestoreProfile } from '../identity-deletion.server.ts'

export function changeUserProfile(
  { subject }: Principal,
  command: ProfileChange | InterfaceLocaleCommand,
) {
  if (command.action === 'set-interface-locale')
    return setInterfaceLocale(subject, command, writeFirestoreInterfaceLocale)
  return changeProfile(subject, command, {
    status: writeFirestoreProfileStatus,
    rename: renameFirestoreProfile,
    remove: removeFirestoreProfile,
  })
}
