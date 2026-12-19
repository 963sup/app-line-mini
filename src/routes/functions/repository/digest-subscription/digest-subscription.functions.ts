import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operateDigestSubscription } from '../../../../bootstrap/operations/content/index.server.ts'
import { digestSubscriptionContract } from '../../../../contexts/collaboration/repository/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(digestSubscriptionContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(digestSubscriptionContract, data),
      await withPrincipal(getRequest(), data, operateDigestSubscription),
    ),
  )
