import * as v from 'valibot'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { repositorySubscriptionForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { setSubscriptionContract } from '../../../../contexts/communication/notification/contracts/operations/subscription/set-subscription.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(setSubscriptionContract.input)
  .handler(async ({ data }) =>
    v.parse(
      setSubscriptionContract.output,
      await withPrincipal(getRequest(), data, repositorySubscriptionForActor),
    ),
  )
