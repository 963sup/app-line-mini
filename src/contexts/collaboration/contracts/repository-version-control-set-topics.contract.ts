import { normalizeTopics } from '../domain/repository-metadata.vo.ts'
import * as v from 'valibot'
import { failure, resource } from './repository-version-resource.schema.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

export const setTopicsContract = {
  operationId: 'repository.repository.setTopics',
  authentication: 'required',
  http: { method: 'PUT', path: '/api/repos/$owner/$repo/topics', status: 200 },
  input: v.strictObject({
    ...resource,
    subject: resourceFieldSchema,
    requestId: v.pipe(v.string(), v.uuid()),
    expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    names: v.pipe(
      v.array(v.pipe(v.string(), v.maxLength(50))),
      v.maxLength(20),
      v.transform((names) => normalizeTopics(names)),
    ),
  }),
  output: v.union([v.object({ status: v.literal('ok'), names: v.array(v.string()) }), failure]),
} as const
