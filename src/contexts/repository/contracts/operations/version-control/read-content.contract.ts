import * as v from 'valibot'
import { contentSchema, failure, ref, resource } from './version-resource-schema.ts'

export const contract = {
  operationId: 'repository.versionContent.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/contents/$resourceId',
    status: 200,
  },
  input: v.strictObject({ ...resource, resourceId: ref, ref: v.optional(ref) }),
  output: v.union([v.object({ status: v.literal('ok'), entry: contentSchema }), failure]),
} as const
