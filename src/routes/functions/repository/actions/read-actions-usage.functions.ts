import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { readActionsUsageForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { readActionsUsageContract } from '../../../../contexts/collaboration/repository/contracts/operations/actions/read-actions-usage.contract.ts'

export const readActionsUsage = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readActionsUsageContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readActionsUsageContract.output,
      await withPrincipal(getRequest(), data, readActionsUsageForActor),
    ),
  )
