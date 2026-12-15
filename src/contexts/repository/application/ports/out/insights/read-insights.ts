import type { VersionReader, VersionScope } from '../version-control/store.ts'
import type { DiscussionContribution } from '../../../../domain/discussion/contribution-insights.ts'
import type {
  TrafficDay,
  TrafficSection,
  TrafficSource,
} from '../../../../domain/traffic/traffic.ts'
import type { DependencyEdge } from '../../../../domain/issue-relation-graph/dependency-insights.ts'
import type { MeasuredDeliveryAttempt } from '../../../../domain/actions/delivery-attempt.ts'
import type { RunMetric } from '../../../../domain/actions/run-metrics.ts'

export type InsightScope = VersionScope
export type ObserveVisit = InsightScope & {
  requestId: string
  section: TrafficSection
  source?: TrafficSource
}
type InsightAccess = { ownerId: string; canMaintain: boolean }
export type InsightReader = {
  versions: VersionReader
  /** Newest candidates through the same observation time as the community chart. Older history informs first participation. */
  issueActivity: (
    id: string,
    now: number,
  ) => Promise<{ facts: Array<{ authorId?: string; createdAt?: number }>; limited: boolean }>

  access: (repositoryId: string, subject: string) => Promise<InsightAccess | undefined>
  discussionFacts: (
    repositoryId: string,
  ) => Promise<{ facts: Array<DiscussionContribution>; limited: boolean }>
  trafficDays: (repositoryId: string, now: number) => Promise<Array<TrafficDay>>
  dependencies: (
    repositoryId: string,
    subject: string,
  ) => Promise<{ edges: Array<DependencyEdge>; limited: boolean }>
  actionRuns: (
    repositoryId: string,
    now: number,
  ) => Promise<{
    runs: Array<RunMetric>
    attempts: Array<MeasuredDeliveryAttempt>
    attemptsLimited: boolean
    pending: number
    limited: boolean
  }>
}
export type InsightStore = {
  read: <T>(work: (reader: InsightReader) => Promise<T>) => Promise<T>
  observe: (
    input: ObserveVisit,
    now: number,
  ) => Promise<{ status: 'ok' | 'forbidden' | 'not-found' | 'conflict' | 'limit' }>
}
