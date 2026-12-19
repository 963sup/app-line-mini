import { trafficBucket } from '../../../domain/insights/traffic.ts'
import type { InsightStore, ObserveVisit } from '../../ports/out/insights/read-insights.ts'

/** A measured page navigation is a separate authorized write, never a side effect of reading. */
export function observeVisit(
  subject: string,
  input: ObserveVisit,
  store: InsightStore,
  now: number,
) {
  if (subject !== input.subject) return Promise.resolve({ status: 'forbidden' } as const)
  return store.observe(input, trafficBucket(now))
}
