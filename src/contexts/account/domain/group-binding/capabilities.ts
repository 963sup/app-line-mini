import type { ResourceScope } from '../../../../core/resource/scope.ts'

export const lineCapabilities = {
  'check-in-out': {
    label: '簽到簽退',
    kinds: ['Repository'],
  },
  'issue-closed': {
    label: 'Issue 關閉通知',
    kinds: ['Repository'],
  },
} as const satisfies Record<string, { label: string; kinds: readonly ResourceScope['kind'][] }>

export type LineCapability = keyof typeof lineCapabilities
export function capabilitiesFor(kind: ResourceScope['kind']): LineCapability[] {
  return (Object.keys(lineCapabilities) as LineCapability[]).filter((id) =>
    (lineCapabilities[id].kinds as readonly ResourceScope['kind'][]).includes(kind),
  )
}
