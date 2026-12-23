import {
  repositoryDetailFields,
  repositoryIdentityFields,
} from './repository-projection-fields.schema.ts'
import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'

export const readAddressContract = {
  operationId: 'repository.repository.readAddress',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/', status: 200 },
  input: v.strictObject({
    owner: v.pipe(v.string(), v.maxLength(39)),
    repo: v.pipe(v.string(), v.maxLength(100)),
    ref: v.optional(v.pipe(v.string(), v.maxLength(160))),
  }),
  output: v.union([
    failure,
    v.object({
      status: v.literal('ok'),
      ...repositoryIdentityFields,
      ...repositoryDetailFields,
      number: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
      kind: v.optional(v.picklist(['issue', 'pull'])),
    }),
  ]),
} as const
