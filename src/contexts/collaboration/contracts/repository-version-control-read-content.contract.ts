import * as v from 'valibot'
import { contentSchema, failure, ref, resource } from './repository-version-resource.schema.ts'

export const readContentContract = {
  operationId: 'repository.versionContent.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/contents/$path',
    status: 200,
  },
  input: v.strictObject({ ...resource, resourceId: ref, ref: v.optional(ref) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      entry: contentSchema,
      type: v.literal('file'),
      name: v.pipe(v.string(), ref),
      path: v.pipe(v.string(), ref),
      sha: v.pipe(v.string(), ref),
      size: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      url: v.string(),
      html_url: v.null(),
      git_url: v.null(),
      download_url: v.null(),
      encoding: v.literal('base64'),
      content: v.string(),
      _links: v.object({ self: v.string(), html: v.null(), git: v.null() }),
    }),
    failure,
  ]),
} as const
