import type { CheckInOutEvent } from '../../../operations/contracts/workforce-public.api.ts'
import type { RepositoryEvent } from '../../contracts/repository-public.api.ts'
import type { VersionReader, VersionScope } from './repository-store.out-port.ts'
import type { DiscussionContribution } from '../../domain/repository-discussion-contribution-insights.service.ts'
import type {
  TrafficDay,
  TrafficSection,
  TrafficSource,
  trafficBucket,
} from '../../domain/repository-insights-traffic.service.ts'
import type { DependencyEdge } from '../../domain/repository-issue-relation-graph-dependency-insights.service.ts'
import type { MeasuredDeliveryAttempt } from '../../domain/repository-actions-delivery-attempt.entity.ts'
import type {
  ActionWindow,
  RunMetric,
} from '../../domain/repository-actions-run-metrics.service.ts'

export type ObserveVisit = VersionScope & {
  requestId: string
  section: TrafficSection
  source?: TrafficSource
}
/** The authorized pulse projects activity occurrences; Workforce remains their producer. */
export type RepositoryPulseEvent =
  | RepositoryEvent
  | Pick<CheckInOutEvent, 'type' | 'occurredAt' | 'actorId' | 'ownerId'>

type InsightAccess = { ownerId: string; canMaintain: boolean }
export type InsightReader = {
  versions: Pick<VersionReader, 'access' | 'state'>
  /** Newest candidates through the same observation time as the community chart. Older history informs first participation. */
  issueActivity: (
    id: string,
    now: number,
  ) => Promise<{ facts: Array<{ authorId?: string; createdAt?: number }>; limited: boolean }>

  access: (repositoryId: string, subject: string) => Promise<InsightAccess | undefined>
  discussionFacts: (
    repositoryId: string,
  ) => Promise<{ facts: Array<DiscussionContribution>; limited: boolean }>
  trafficDays: (repositoryId: string, dates: ReadonlyArray<string>) => Promise<Array<TrafficDay>>
  dependencies: (
    repositoryId: string,
    subject: string,
  ) => Promise<{ edges: Array<DependencyEdge>; limited: boolean }>
  actionRuns: (
    repositoryId: string,
    window: ActionWindow,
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
    bucket: ReturnType<typeof trafficBucket>,
  ) => Promise<{ status: 'ok' | 'forbidden' | 'not-found' | 'conflict' | 'limit' }>
}
