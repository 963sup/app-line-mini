import type { ResourceScope } from '../../../../core/resource/scope.ts'

export type InteractionIntent = {
  capability: 'check-in-out'
  action: 'check-in' | 'check-out'
  target?: string
}

export type InteractionResult = {
  status: string
  resource: ResourceScope | null
}
