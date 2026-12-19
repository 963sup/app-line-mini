import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { pointsContract } from '../../../../../contexts/operations/resource/contracts/operations/points/points.contract.ts'
import { pointsForActor } from '../../../../../bootstrap/operations/points/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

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
