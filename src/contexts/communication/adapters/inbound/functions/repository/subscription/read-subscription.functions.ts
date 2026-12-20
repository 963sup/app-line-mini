import * as v from 'valibot'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { repositorySubscriptionForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readSubscriptionContract } from '../../../../../contracts/notification-subscription-read-subscription.contract.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(readSubscriptionContract.input)
  .handler(async ({ data }) =>
    v.parse(
      readSubscriptionContract.output,
      await withPrincipal(getRequest(), data, repositorySubscriptionForActor),
    ),
  )
