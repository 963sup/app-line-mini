import type { ResourceScope } from '../../../../core/resource/scope.ts'

export type InteractionIntent = {
  capability: 'attendance'
  action: 'check-in' | 'check-out'
  target?: string
}

export type InteractionResult = {
  status: string
  resource: ResourceScope | null
}
