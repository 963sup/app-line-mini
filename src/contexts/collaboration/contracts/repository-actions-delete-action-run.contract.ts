import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'

export const deleteActionRunContract = {
  operationId: 'repository.actionRun.delete',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/repos/$owner/$repo/actions/runs/$run_id', status: 204 },
  input: v.strictObject({ run_id: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)) }),
  output: v.union([v.object({ status: v.literal('ok') }), failure]),
} as const
