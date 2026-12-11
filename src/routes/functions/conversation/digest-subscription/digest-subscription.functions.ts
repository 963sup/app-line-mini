import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operateDigestSubscription } from '../../../../bootstrap/operations/conversation/digest-subscription.server.ts'
import { contract } from '../../../../contexts/conversation/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(contract, data),
      await withPrincipal(getRequest(), data, operateDigestSubscription),
    ),
  )
