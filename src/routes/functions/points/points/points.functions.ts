import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/points/contracts/operations/points/points.contract.ts'
import { pointsForActor } from '../../../../bootstrap/operations/points/points.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

/** Authenticated and schema-validated RPC for all named Points operations. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => v.parse(contract.input, input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(contract, data),
      await withPrincipal(getRequest(), data, pointsForActor),
    ),
  )
