import * as v from 'valibot'
import {
  checkedRun,
  runFailure,
  runInput,
  runRelations,
  validSnapshotRun,
} from './repository-action-run.schema.ts'

export const readActionRunsContract = {
  operationId: 'repository.actionRun.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/actions/runs/', status: 200 },
  input: runInput(false),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      total_count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      workflow_runs: v.array(
        v.pipe(
          v.object({ ...checkedRun.entries, ...runRelations }),
          v.check((run) => validSnapshotRun(run)),
        ),
      ),
    }),
    runFailure,
  ]),
} as const
