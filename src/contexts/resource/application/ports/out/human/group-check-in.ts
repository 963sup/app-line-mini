import type { ResourceScope } from '../../../../../../core/resource/scope.ts'

/** Only the attendance window and resource facts enter the check-in decision. */
export type CheckInSource = {
  resource: ResourceScope
  ownerId: string
  incarnation?: string
  groupId: string
  capturedAt: number
  activatedAt: number
  state: 'active' | 'disabled'
  capabilities: { 'check-in-out'?: number }
}

export type GroupParticipation =
  | { action: 'break'; requestedAt: number }
  | { action: 'movement'; requestedAt: number }
  | { action: 'check-in' }
  | { action: 'check-out'; requestedAt: number }
export type GroupSources<TAccess, TEvent> = {
  bindings: () => Promise<Array<CheckInSource>>
  isPresent: (binding: CheckInSource) => Promise<boolean>
  authorize: (binding: CheckInSource, subject: string) => Promise<TAccess | undefined>
  perform: (
    binding: CheckInSource,
    access: TAccess,
    subject: string,
    intent: GroupParticipation,
  ) => Promise<{ status: string; event?: TEvent }>
}
