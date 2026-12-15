export const insightSections = [
  'pulse',
  'contributors',
  'people',
  'community',
  'community-standards',
  'traffic',
  'commits',
  'frequency',
  'dependency',
  'network',
  'forks',
  'actions-usage-metrics',
  'actions-performance-metrics',
] as const
export type InsightSection = (typeof insightSections)[number]
export function isInsightSection(section: string, ownerId: string): section is InsightSection {
  return (
    (section !== 'people' || ownerId.startsWith('organization:')) &&
    insightSections.some((id) => id === section)
  )
}
