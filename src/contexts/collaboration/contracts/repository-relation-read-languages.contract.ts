import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'

export const readLanguagesContract = {
  operationId: 'repository.relation.readLanguages',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/languages', status: 200 },
  input: v.strictObject({}),
  output: v.union([
    v.object({ status: v.literal('ok'), languages: v.record(v.string(), v.number()) }),
    failure,
  ]),
} as const
