import * as v from 'valibot'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { repositorySubscriptionForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { setSubscriptionContract } from '../../../../../contracts/notification-subscription-set-subscription.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(setSubscriptionContract.input)
  .handler(async ({ data }) =>
    v.parse(
      setSubscriptionContract.output,
      await withPrincipal(getRequest(), data, repositorySubscriptionForActor),
    ),
  )
