import type { UsernameStore } from '../username/username-store.ts'
import type { resolveLineBinding } from '../../../../domain/identity/line-binding.ts'

/** One signed conversation advances its registration and name reservation atomically. */
export type RegistrationStep = {
  eventId: string
  timestamp: number
  expires: number
  stage: 'name' | 'username' | 'closed' | 'created'
  displayName?: string
  uid?: string
}

export interface RegistrationStore {
  step: () => Promise<RegistrationStep | undefined>
  save: (step: RegistrationStep) => void
  identity: () => Promise<ReturnType<typeof resolveLineBinding>>
  names: UsernameStore
  create: (uid: string, displayName: string, name: string) => void
}
