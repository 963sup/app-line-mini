import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { observeVisitContract } from '../../../../contexts/collaboration/repository/contracts/operations/traffic/observe-visit.contract.ts'
import { observeVisitForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

/** Formal named operation; authorization is evaluated by the source use case. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(observeVisitContract.input))
  .handler(async ({ data }) =>
    v.parse(
      observeVisitContract.output,
      await withPrincipal(getRequest(), data, observeVisitForActor),
    ),
  )
