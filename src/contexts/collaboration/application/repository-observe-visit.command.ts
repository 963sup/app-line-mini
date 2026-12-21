import { trafficBucket } from '../domain/repository-insights-traffic.service.ts'
import type {
  InsightStore,
  ObserveVisit,
} from '../ports/outbound/repository-read-insights.out-port.ts'

/** A measured page navigation is a separate authorized write, never a side effect of reading. */
export function observeVisit(
  subject: string,
  input: ObserveVisit,
  store: Pick<InsightStore, 'observe'>,
  now: number,
) {
  if (subject !== input.subject) return Promise.resolve({ status: 'forbidden' } as const)
  return store.observe(input, trafficBucket(now))
}
