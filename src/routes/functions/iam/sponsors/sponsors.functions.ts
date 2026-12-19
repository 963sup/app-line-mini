import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { sponsorsContract } from '../../../../contexts/engagement/social/contracts/operations/sponsors/sponsors.contract.ts'
import { sponsorsForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(sponsorsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(sponsorsContract, data),
      await withPrincipal(getRequest(), data, sponsorsForActor),
    ),
  )
