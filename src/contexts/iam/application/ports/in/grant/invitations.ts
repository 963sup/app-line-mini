import type { InvitationTarget } from '../../../../domain/relationship/invitation.ts'
import type { RepositoryRole } from '../../../../domain/relationship/role.ts'

/** A link names exactly one repository. Named invitations may also grant account membership. */
export type InvitationCommand =
  | {
      action: 'send'
      role?: RepositoryRole
      target: InvitationTarget
      uid: string
      attempt: string
      previous?: string
    }
  | {
      action: 'create-link'
      target: Required<InvitationTarget>
      token: string
      attempt: string
    }
  | { action: 'preview-link'; token: string }
  | { action: 'redeem-link'; token: string }
  | { action: 'accept' | 'revoke'; id: string; attempt: string }
export type InvitationQuery = { view: 'inbox' } | { view: 'governance'; target: InvitationTarget }
