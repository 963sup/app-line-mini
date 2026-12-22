import { validRunHistory } from '../domain/repository-actions-run.vo.ts'
import * as v from 'valibot'
import { manualRun, runFailure, runFields, runInput } from './repository-action-run.schema.ts'

export const readActionRunContract = {
  operationId: 'repository.actionRun.read',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/actions/runs/$run_id', status: 200 },
  input: runInput(true),
  output: v.union([
    v.pipe(
      v.object({ status: v.literal('ok'), ...manualRun.entries, ...runFields }),
      v.check((run) => validRunHistory(run)),
    ),
    runFailure,
  ]),
} as const
