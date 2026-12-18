/** Input and result of a verified private LINE registration conversation. */
export type RegistrationEvent = { eventId: string; timestamp: number }

export type RegistrationInput = RegistrationEvent &
  (
    | { kind: 'start'; displayName?: string }
    | { kind: 'confirm'; draftId: string }
    | { kind: 'cancel'; draftId?: string }
  )

export type RegistrationOffer = {
  status: 'confirm'
  draftId: string
  displayName: string
  username: string
}
export type RegistrationResult =
  | RegistrationOffer
  | 'created'
  | 'registered'
  | 'conflict'
  | 'cancelled'
  | 'expired'
  | 'stale'
  | 'profileUnavailable'
  | undefined
