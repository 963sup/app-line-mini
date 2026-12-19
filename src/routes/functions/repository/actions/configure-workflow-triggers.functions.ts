import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { configureWorkflowTriggersContract } from '../../../../contexts/collaboration/repository/contracts/operations/actions/configure-workflow-triggers.contract.ts'
import { manageManualWorkflowForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(configureWorkflowTriggersContract.input))
  .handler(async ({ data }) =>
    v.parse(
      configureWorkflowTriggersContract.output,
      await withPrincipal(getRequest(), data, manageManualWorkflowForActor),
    ),
  )
