import type { VersionScope } from '../ports/outbound/repository-store.out-port.ts'
import type { InsightStore } from '../ports/outbound/repository-read-insights.out-port.ts'
import { trafficWindow } from '../domain/repository-insights-traffic.service.ts'
import { dailyTraffic, summarizeTraffic } from './repository-traffic.query.ts'
import { pullSource } from './repository-pull-access.service.ts'
import {
  communityActivity,
  summarizeDiscussionContributions,
} from '../domain/repository-discussion-contribution-insights.service.ts'
import { summarizeDependencies } from '../domain/repository-issue-relation-graph-dependency-insights.service.ts'
import { summarizeDeliveryAttempts } from '../domain/repository-actions-delivery-attempt.entity.ts'
import {
  actionWindow,
  summarizeRunMetrics,
} from '../domain/repository-actions-run-metrics.service.ts'

/** Each named query resolves the same current repository and only loads its own facts. */
export async function readSourceInsights(
  subject: string,
  input: VersionScope & { section: 'community' | 'traffic' | 'dependency' | 'actions' },
  store: Pick<InsightStore, 'read'>,
  now: number,
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  return store.read(async (reader) => {
    const access = await reader.access(input.repositoryId, subject)
    if (!access || access.ownerId !== input.ownerId) return { status: 'not-found' } as const
    const id = input.repositoryId
    const traffic = async () => {
      const dates = trafficWindow(now)
      return dailyTraffic(await reader.trafficDays(id, dates), dates)
    }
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
        traffic: (await traffic()).daily,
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
        ...summarizeTraffic(await traffic()),
      } as const
    const window = actionWindow(now)
    const { runs, pending, limited, attempts, attemptsLimited } = await reader.actionRuns(
      id,
      window,
    )
    return {
      status: 'ok',
      section: 'actions',
      ...summarizeRunMetrics(runs, pending, window),
      deliveryAttempts: summarizeDeliveryAttempts(attempts, window.from, window.until),
      attemptsLimited,
      limited,
    } as const
  })
}
