import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readManualWorkflowContract } from '../../../../contexts/collaboration/repository/contracts/operations/actions/read-manual-workflow.contract.ts'
import { readManualWorkflowForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readManualWorkflowContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readManualWorkflowContract.output,
      await withPrincipal(getRequest(), data, readManualWorkflowForActor),
    ),
  )
