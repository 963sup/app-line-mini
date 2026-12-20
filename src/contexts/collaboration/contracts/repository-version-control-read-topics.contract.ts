import * as v from 'valibot'
import { failure, resource } from './repository-version-resource.schema.ts'

export const readTopicsContract = {
  operationId: 'repository.repository.topics',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/topics', status: 200 },
  input: v.strictObject({ ...resource }),
  output: v.union([
    v.object({ status: v.literal('ok'), topics: v.array(v.string()), version: v.number() }),
    failure,
  ]),
} as const
