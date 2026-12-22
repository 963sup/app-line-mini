import * as v from 'valibot'
import { failure, resource, pagination } from './repository-version-resource.schema.ts'

export const readTopicsContract = {
  operationId: 'repository.repository.topics',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/topics', status: 200 },
  input: v.strictObject({ ...resource, ...pagination }),
  output: v.union([
    v.object({ status: v.literal('ok'), names: v.array(v.string()), version: v.number() }),
    failure,
  ]),
} as const
