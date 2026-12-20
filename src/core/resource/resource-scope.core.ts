import type { ResourceRef } from './resource-ref.core.ts'

export const resourceKinds = [
  'User',
  'Enterprise',
  'Organization',
  'Team',
  'Project',
  'Repository',
] as const

export type ResourceScope = ResourceRef<(typeof resourceKinds)[number]>
