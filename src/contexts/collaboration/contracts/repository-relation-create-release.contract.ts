import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { release, requestId, text } from './repository-relation.schema.ts'
import { isValidBranchName } from '../domain/repository-version-control-branch.entity.ts'

export const createReleaseContract = {
  operationId: 'repository.relation.createRelease',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/releases', status: 201 },
  input: v.strictObject({
    requestId,
    tag_name: v.pipe(v.string(), v.check(isValidBranchName)),
    target_commitish: v.optional(text),
    discussion_category_name: v.optional(v.pipe(text, v.maxLength(100))),
    generate_release_notes: v.optional(v.boolean()),
    make_latest: v.optional(v.picklist(['true', 'false', 'legacy'])),
    name: v.optional(text),
    body: v.optional(v.pipe(v.string(), v.maxLength(4096)), ''),
    draft: v.optional(v.literal(false)),
    prerelease: v.optional(v.boolean(), false),
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...release.entries }), failure]),
} as const
