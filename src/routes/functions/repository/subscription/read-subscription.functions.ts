import * as v from 'valibot'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { repositorySubscriptionForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readSubscriptionContract } from '../../../../contexts/communication/notification/contracts/operations/subscription/read-subscription.contract.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(readSubscriptionContract.input)
  .handler(async ({ data }) =>
    v.parse(
      readSubscriptionContract.output,
      await withPrincipal(getRequest(), data, repositorySubscriptionForActor),
    ),
  )
