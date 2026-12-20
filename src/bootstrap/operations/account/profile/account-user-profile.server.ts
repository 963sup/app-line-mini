import { setInterfaceLocale } from '../../../../contexts/platform/contracts/preference-application.api.ts'
import type { InterfaceLocaleCommand } from '../../../../contexts/platform/contracts/preference-public.api.ts'
import type { Principal } from '../account-principal.server.ts'
import { changeUserProfile as changeProfile } from '../../../../contexts/engagement/contracts/social-application.api.ts'
import type { ProfileChange } from '../../../../contexts/engagement/contracts/social-application.api.ts'
import {
  renameFirestoreProfile,
  writeFirestoreInterfaceLocale,
  writeFirestoreProfileStatus,
} from '../../../dependencies/account/firestore/account-profile.server.ts'
import { removeFirestoreProfile } from '../account-identity-deletion.server.ts'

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
