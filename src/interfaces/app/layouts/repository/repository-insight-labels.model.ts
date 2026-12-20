import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { InsightSection } from './repository-insight-sections.model'

export const insightLabels = {
  pulse: m.pulse_nav,
  contributors: m.contributors,
  people: m.people_nav,
  community: m.community_nav,
  'community-standards': m.community_standards_nav,
  traffic: m.traffic_nav,
  commits: m.commits_nav,
  frequency: m.frequency_nav,
  dependency: m.dependency_nav,
  network: m.network_nav,
  forks: m.forks_nav,
  'actions-usage-metrics': m.actions_usage_nav,
  'actions-performance-metrics': m.actions_performance_nav,
} satisfies Record<InsightSection, () => string>
