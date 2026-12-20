import * as v from 'valibot'
import { failure, pullSchema, resource } from './repository-version-resource.schema.ts'

export const readPullContract = {
  operationId: 'repository.pullRequest.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/pulls/$pullNumber',
    status: 200,
  },
  input: v.strictObject({ ...resource, pullNumber: v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/)) }),
  output: v.union([v.object({ status: v.literal('ok'), pull: pullSchema }), failure]),
} as const
