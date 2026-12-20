import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../../../../../core/operation/operation-contract.core.ts'
import { operationResponse } from '../../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { pointsContract } from '../../../../../../contracts/resource-points-points.contract.ts'
import { pointsForActor } from '../../../../../../../../bootstrap/operations/points/points-public.server.ts'
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'

/** Authenticated and schema-validated RPC for all named Points operations. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(pointsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(pointsContract, data),
      await withPrincipal(getRequest(), data, pointsForActor),
    ),
  )
