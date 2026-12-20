export type CreationKind = 'organization' | 'team' | 'project' | 'repository'
export type CreationOwner = { id: string; label: string; version: number }
export type CreationIdentity = { bot: string; user: string; subject: string }
export type CreationCard = { id: string; revision: number }
type Step = 'owner' | 'name' | 'confirm' | 'executing' | 'done' | 'cancelled'
export type CreationSession = CreationIdentity &
  CreationCard & {
    kind: CreationKind
    requestId: string
    step: Step
    owners: Array<CreationOwner>
    index: number
    page: number
    name: string
    expires: number
    last: number
    events: Array<string>
    attempt: number
    result: string
  }
export type CreationInput =
  | { action: 'start'; kind: CreationKind; name: string }
  | { action: 'name'; name: string }
  | {
      action: 'cancel' | 'back' | 'restart' | 'edit' | 'confirm' | 'next' | 'previous' | 'choose'
      index?: number
      card?: CreationCard
    }

export function canConfirmCreation(
  draft: CreationIdentity & CreationCard & { step: Step; expires: number },
  input: CreationIdentity & CreationCard & { now: number; allowed: boolean },
) {
  return (
    draft.step === 'confirm' &&
    input.allowed &&
    input.now < draft.expires &&
    draft.bot === input.bot &&
    draft.user === input.user &&
    draft.subject === input.subject &&
    draft.id === input.id &&
    draft.revision === input.revision
  )
}
