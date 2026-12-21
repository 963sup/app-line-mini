import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { operateDigestSubscription } from '../../../../../../../bootstrap/operations/line-messaging/line-messaging-public.server.ts'
import { digestSubscriptionContract } from '../../../../../contracts/notification-digest-subscription-digest-subscription.contract.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(digestSubscriptionContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(digestSubscriptionContract, data),
      await withPrincipal(getRequest(), data, operateDigestSubscription),
    ),
  )
