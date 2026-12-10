export const resourceKinds = ['User', 'Enterprise', 'Organization', 'Team', 'Repository'] as const

export type ResourceScope = { kind: (typeof resourceKinds)[number]; id: string }
