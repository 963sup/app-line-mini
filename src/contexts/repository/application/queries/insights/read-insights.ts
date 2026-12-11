import type { InsightScope, InsightStore } from '../../ports/out/insights/read-insights.ts'
import { summarizeTraffic } from '../../../domain/traffic/traffic.ts'
import { summarizeDiscussionContributions } from '../../../domain/discussion/contribution-insights.ts'
import { summarizeDependencies } from '../../../domain/issue-relation-graph/dependency-insights.ts'
import { summarizeDeliveryAttempts } from '../../../domain/actions/delivery-attempt.ts'
import { summarizeRunMetrics } from '../../../domain/actions/run-metrics.ts'

/** Each named query resolves the same current repository and only loads its own facts. */
export async function readSourceInsights(
  subject: string,
  input: InsightScope & { section: 'community' | 'traffic' | 'dependency' | 'actions' },
  store: InsightStore,
  now: number,
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  return store.read(async (reader) => {
    const access = await reader.access(input.repositoryId, subject)
    if (!access || access.ownerId !== input.ownerId) return { status: 'not-found' } as const
    const id = input.repositoryId
    if (input.section === 'community') {
      const { facts, limited } = await reader.discussionFacts(id)
      return {
        status: 'ok',
        section: 'community',
        ...summarizeDiscussionContributions(facts, now),
        limited,
        traffic: summarizeTraffic(await reader.trafficDays(id, now), now).daily,
      } as const
    }
    if (input.section === 'dependency') {
      const { edges, limited } = await reader.dependencies(id, subject)
      return {
        status: 'ok',
        section: 'dependency',
        ...summarizeDependencies(id, edges),
        limited,
      } as const
    }
    if (!access.canMaintain) return { status: 'forbidden' } as const
    if (input.section === 'traffic')
      return {
        status: 'ok',
        section: 'traffic',
        ...summarizeTraffic(await reader.trafficDays(id, now), now),
      } as const
    const { runs, pending, limited, attempts, attemptsLimited } = await reader.actionRuns(id, now)
    return {
      status: 'ok',
      section: 'actions',
      ...summarizeRunMetrics(runs, pending, now),
      deliveryAttempts: summarizeDeliveryAttempts(attempts, now - 7 * 86_400_000, now + 1),
      attemptsLimited,
      limited,
    } as const
  })
}
