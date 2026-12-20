import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { sponsorsContract } from '../../../../../contracts/social-sponsors-sponsors.contract.ts'
import { sponsorsForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(sponsorsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(sponsorsContract, data),
      await withPrincipal(getRequest(), data, sponsorsForActor),
    ),
  )
