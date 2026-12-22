import * as v from 'valibot'
import { manualRun, runFailure, runInput } from './repository-action-run.schema.ts'

export const readActionRunContract = {
  operationId: 'repository.actionRun.read',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/actions/runs/$run_id', status: 200 },
  input: runInput(true),
  output: v.union([v.object({ status: v.literal('ok'), ...manualRun.entries }), runFailure]),
} as const
