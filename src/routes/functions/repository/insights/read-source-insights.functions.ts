import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/insights/read-source-insights.contract.ts'
import { readSourceInsightsForActor } from '../../../../bootstrap/operations/repository/insights/read-source-insights.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

/** Formal named operation; authorization is evaluated by the source use case. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => v.parse(contract.input, input))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, readSourceInsightsForActor)),
  )
