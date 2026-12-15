import type { ResourceRef } from './ref.ts'

export const resourceKinds = [
  'User',
  'Enterprise',
  'Organization',
  'Team',
  'Project',
  'Repository',
] as const

export type ResourceScope = ResourceRef<(typeof resourceKinds)[number]>
