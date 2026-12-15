import type { InsightScope, InsightStore } from '../../ports/out/insights/read-insights.ts'
import { summarizeTraffic } from '../../../domain/traffic/traffic.ts'
import { pullSource } from '../../commands/version-control/manage-version-control.ts'
import {
  communityActivity,
  summarizeDiscussionContributions,
} from '../../../domain/discussion/contribution-insights.ts'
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
      const summary = summarizeDiscussionContributions(facts, now)
      const issues = await reader.issueActivity(id, now)
      const base = await reader.versions.access(id, subject)
      const pulls: Array<{ authorId: string; createdAt: number }> = []
      const state = base?.canRead ? await reader.versions.state(id) : undefined
      if (base && state)
        for (const stored of state.pulls) {
          if (!(await pullSource(reader.versions, subject, base, stored))) continue
          const pr = stored.request
          pulls.push({ authorId: pr.authorId, createdAt: pr.createdAt })
          if (pr.state === 'merged') pulls.push({ authorId: pr.mergedBy, createdAt: pr.mergedAt })
        }
      return {
        status: 'ok',
        section: 'community',
        ...summary,
        activity: communityActivity(
          summary.daily,
          { discussion: facts, issues: issues.facts, pulls },
          now,
        ),
        limited: limited || issues.limited,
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
