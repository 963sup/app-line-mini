import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readSourceInsightsContract } from '../../../../../contracts/repository-insights-read-source-insights.contract.ts'
import { readSourceInsightsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

/** Formal named operation; authorization is evaluated by the source use case. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readSourceInsightsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readSourceInsightsContract.output,
      await withPrincipal(getRequest(), data, readSourceInsightsForActor),
    ),
  )
