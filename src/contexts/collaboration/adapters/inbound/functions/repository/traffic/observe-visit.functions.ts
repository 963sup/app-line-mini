import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { observeVisitContract } from '../../../../../contracts/repository-traffic-observe-visit.contract.ts'
import { observeVisitForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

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
