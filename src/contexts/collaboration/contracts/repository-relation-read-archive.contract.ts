import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { text } from './repository-relation.schema.ts'

export const readArchiveContract = {
  operationId: 'repository.relation.readArchive',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/zipball/$ref', status: 302 },
  input: v.strictObject({ ref: text, download: v.optional(v.literal('1')) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      location: v.pipe(v.string(), v.startsWith('/api/repos/')),
    }),
    v.object({ status: v.literal('ok'), archive: v.instance(Uint8Array) }),
    failure,
  ]),
} as const
