import type {
  AccessInvitation,
  InvitationTarget,
} from '../../../../domain/access-invitation/access-invitation.ts'

/** The source command's current snapshot and atomic write/grant capabilities. */
type InvitationAuthority = {
  name?: string
  version: number
  generation: number
  archived: boolean
}
export type InvitationTransaction = {
  authority: (subject: string, target: InvitationTarget) => Promise<InvitationAuthority | undefined>
  userExists: (uid: string) => Promise<boolean>
  usedAttempt: (attempt: string) => Promise<boolean>
  record: (invitation: AccessInvitation, previous?: AccessInvitation) => void
  grant: (invitation: AccessInvitation, version: number) => Promise<boolean>
}
