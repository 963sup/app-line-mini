import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'

export const lineCapabilities = {
  'check-in-out': {
    label: '簽到簽退',
    kinds: ['Repository'],
  },
  'issue-closed': {
    label: 'Issue 關閉通知',
    kinds: ['Repository'],
  },
} as const satisfies Record<string, { label: string; kinds: ReadonlyArray<ResourceScope['kind']> }>

export type LineCapability = keyof typeof lineCapabilities
export function capabilitiesFor(kind: ResourceScope['kind']): Array<LineCapability> {
  return (Object.keys(lineCapabilities) as Array<LineCapability>).filter((id) =>
    (lineCapabilities[id].kinds as ReadonlyArray<ResourceScope['kind']>).includes(kind),
  )
}

export type GroupAction =
  | 'bindings'
  | 'unbind'
  | 'progress'
  | 'report'
  | 'deliver'
  | 'check'
  | 'accept'
  | 'attendance'
  | 'recording'
  | 'summary'
  | 'question'

export type GroupCheckInIntent = Readonly<{
  capability: 'check-in-out'
  action: 'check-in' | 'check-out' | 'break' | 'movement' | 'cancel-movement'
  target?: string
}>

export type GroupCheckInResult = Readonly<{
  status: string
  resource: ResourceScope | null
}>

export type GroupCheckInRecord = Readonly<{
  eventId: string
  groupId: string
  subject: string | null
  resource: ResourceScope | null
  capability: GroupCheckInIntent['capability']
  action: GroupCheckInIntent['action']
  result: string
  occurredAt: number
}>
