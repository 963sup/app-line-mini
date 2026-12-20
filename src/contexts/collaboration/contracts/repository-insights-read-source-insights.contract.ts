import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { trafficSections, trafficSources } from '../domain/repository-insights-traffic.service.ts'

const scope = {
  subject: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  repositoryId: v.pipe(v.string(), v.uuid()),
}
const failure = v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) })
const day = v.object({
  day: v.string(),
  views: v.nullable(v.number()),
  unique: v.nullable(v.number()),
  discussions: v.nullable(v.number()),
  limited: v.boolean(),
})
const endpoint = v.object({
  state: v.optional(v.picklist(['open', 'closed'])),
  repositoryId: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  number: v.number(),
  title: v.string(),
})
const edge = v.object({ source: endpoint, target: endpoint })
const actions = {
  community: {
    operationId: 'repository.community.insights',
    input: v.strictObject({ ...scope, section: v.literal('community') }),
  },
  traffic: {
    operationId: 'repository.traffic.read',
    input: v.strictObject({ ...scope, section: v.literal('traffic') }),
  },
  dependency: {
    operationId: 'repository.dependency.read',
    input: v.strictObject({ ...scope, section: v.literal('dependency') }),
  },
  actions: {
    operationId: 'repository.actionRun.metrics',
    input: v.strictObject({ ...scope, section: v.literal('actions') }),
  },
}
const output = v.union([
  failure,
  v.object({
    status: v.literal('ok'),
    section: v.literal('community'),
    unknown: v.number(),
    limited: v.boolean(),
    daily: v.array(
      v.object({
        day: v.string(),
        discussions: v.number(),
        comments: v.number(),
        contributors: v.number(),
        first: v.number(),
      }),
    ),
    activity: v.array(
      v.object({
        day: v.string(),
        discussion: v.number(),
        issues: v.number(),
        pulls: v.number(),
        contributors: v.number(),
        first: v.number(),
      }),
    ),
    traffic: v.array(day),
  }),
  v.object({
    status: v.literal('ok'),
    section: v.literal('traffic'),
    daily: v.array(day),
    breakdown: v.array(
      v.object({
        day: v.string(),
        sources: v.array(
          v.object({ source: v.picklist(trafficSources), count: v.number(), unique: v.number() }),
        ),
        sections: v.array(
          v.object({ section: v.picklist(trafficSections), count: v.number(), unique: v.number() }),
        ),
      }),
    ),
    sources: v.array(v.object({ source: v.picklist(trafficSources), count: v.number() })),
    sections: v.array(v.object({ section: v.picklist(trafficSections), count: v.number() })),
  }),
  v.object({
    status: v.literal('ok'),
    section: v.literal('dependency'),
    dependencies: v.array(edge),
    dependents: v.array(edge),
    limited: v.boolean(),
  }),
  v.object({
    status: v.literal('ok'),
    section: v.literal('actions'),
    count: v.number(),
    pending: v.number(),
    measured: v.number(),
    daily: v.array(
      v.object({
        day: v.string(),
        count: v.number(),
        measured: v.number(),
        averageQueueMs: v.nullable(v.number()),
        averageProcessingMs: v.nullable(v.number()),
      }),
    ),
    averageQueueMs: v.nullable(v.number()),
    averageProcessingMs: v.nullable(v.number()),
    deliveryAttempts: v.object({
      attempts: v.number(),
      successes: v.number(),
      errors: v.number(),
      errorMs: v.number(),
      errorRate: v.nullable(v.number()),
      measured: v.number(),
      totalMs: v.number(),
      averageMs: v.nullable(v.number()),
    }),
    attemptsLimited: v.boolean(),
    limited: v.boolean(),
  }),
])
export const readSourceInsightsContract = {
  authentication: 'required',
  actions,
  input: v.variant('section', [
    actions.community.input,
    actions.traffic.input,
    actions.dependency.input,
    actions.actions.input,
  ]),
  output,
} as const
