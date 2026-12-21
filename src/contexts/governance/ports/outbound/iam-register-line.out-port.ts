import type { UsernameStore } from '../../contracts/organization-public.api.ts'
import type { resolveLineBinding } from '../../domain/iam-identity-line-binding.entity.ts'

/** One signed conversation advances its registration and name reservation atomically. */
export type RegistrationStep = {
  eventId: string
  timestamp: number
  expires: number
} & (
  | { stage: 'name' | 'username'; displayName?: string }
  | { stage: 'confirm'; displayName: string; username: string }
  | { stage: 'closed' }
  | { stage: 'created'; uid: string; draftId?: string }
)

export interface RegistrationStore {
  step: () => Promise<RegistrationStep | undefined>
  save: (step: RegistrationStep) => void
  identity: () => Promise<ReturnType<typeof resolveLineBinding>>
  names: Pick<UsernameStore, 'binding' | 'reserve'>
  create: (uid: string, displayName: string, name: string) => void
}
