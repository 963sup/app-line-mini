import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { readActionsUsageForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readActionsUsageContract } from '../../../../../contracts/repository-actions-read-actions-usage.contract.ts'

export const readActionsUsage = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readActionsUsageContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readActionsUsageContract.output,
      await withPrincipal(getRequest(), data, readActionsUsageForActor),
    ),
  )
