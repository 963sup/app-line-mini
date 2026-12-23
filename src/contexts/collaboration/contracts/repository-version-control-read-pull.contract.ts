import * as v from 'valibot'
import { failure, pullFields, pullSchema, resource } from './repository-version-resource.schema.ts'

export const readPullContract = {
  operationId: 'repository.pullRequest.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/pulls/$pull_number',
    status: 200,
  },
  input: v.strictObject({ ...resource, pullNumber: v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/)) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      ...pullFields,
      pull: v.object({
        request: pullSchema.entries.request,
        changes: pullSchema.entries.changes,
        mergeable: v.boolean(),
        currentBaseCommitId: pullSchema.entries.currentBaseCommitId,
        currentHeadCommitId: pullSchema.entries.currentHeadCommitId,
      }),
    }),
    failure,
  ]),
} as const
