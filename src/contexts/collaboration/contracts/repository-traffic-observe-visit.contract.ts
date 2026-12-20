import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { trafficSections, trafficSources } from '../domain/repository-insights-traffic.service.ts'

export const observeVisitContract = {
  operationId: 'repository.traffic.observe',
  authentication: 'required',
  input: v.strictObject({
    subject: resourceFieldSchema,
    ownerId: resourceFieldSchema,
    repositoryId: v.pipe(v.string(), v.uuid()),
    source: v.optional(v.picklist(trafficSources)),
    requestId: v.pipe(v.string(), v.uuid()),
    section: v.picklist(trafficSections),
  }),
  output: v.object({
    status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'limit', 'unauthenticated']),
  }),
} as const
