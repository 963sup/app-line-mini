import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readManualWorkflowContract } from '../../../../../contracts/repository-actions-read-manual-workflow.contract.ts'
import { readManualWorkflowForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readManualWorkflowContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readManualWorkflowContract.rpcOutput,
      await withPrincipal(getRequest(), data, readManualWorkflowForActor),
    ),
  )
