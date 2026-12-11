export const insightSections = {
  pulse: 'Pulse',
  contributors: 'Contributors',
  people: 'People',
  community: 'Community',
  'community-standards': 'Community standards',
  traffic: 'Traffic',
  commits: 'Commits',
  frequency: 'Frequency',
  dependency: 'Dependency',
  network: 'Network',
  forks: 'Forks',
  'actions-usage-metrics': 'Actions usage metrics',
  'actions-performance-metrics': 'Actions performance metrics',
} as const

export function insightSectionTitle(section: string, ownerId: string) {
  if (section === 'people' && !ownerId.startsWith('organization:')) return undefined
  return section !== 'pulse' && Object.hasOwn(insightSections, section)
    ? insightSections[section as keyof typeof insightSections]
    : undefined
}
