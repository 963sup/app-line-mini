import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { readActionsUsageForActor } from '../../../../bootstrap/operations/repository/actions/read-actions-usage.server.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/actions/read-actions-usage.contract.ts'

export const readActionsUsage = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => v.parse(contract.input, input))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, readActionsUsageForActor)),
  )
