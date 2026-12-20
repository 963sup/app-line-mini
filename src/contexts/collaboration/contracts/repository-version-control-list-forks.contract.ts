import * as v from 'valibot'
import { failure, forkSchema, resource } from './repository-version-resource.schema.ts'

export const listForksContract = {
  operationId: 'repository.fork.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/forks', status: 200 },
  input: v.strictObject({ ...resource }),
  output: v.union([v.object({ status: v.literal('ok'), forks: v.array(forkSchema) }), failure]),
} as const
