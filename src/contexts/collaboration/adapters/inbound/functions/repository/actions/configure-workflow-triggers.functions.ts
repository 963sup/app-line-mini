import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { configureWorkflowTriggersContract } from '../../../../../contracts/repository-actions-configure-workflow-triggers.contract.ts'
import { manageManualWorkflowForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(configureWorkflowTriggersContract.input))
  .handler(async ({ data }) =>
    v.parse(
      configureWorkflowTriggersContract.output,
      await withPrincipal(getRequest(), data, manageManualWorkflowForActor),
    ),
  )
