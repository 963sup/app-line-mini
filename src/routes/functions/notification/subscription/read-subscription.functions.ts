import * as v from 'valibot'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { repositorySubscriptionForActor } from '../../../../bootstrap/operations/notification/subscription/repository-subscription.server.ts'
import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/notification/contracts/operations/subscription/read-subscription.contract.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(contract.input)
  .handler(async ({ data }) =>
    v.parse(
      contract.output,
      await withPrincipal(getRequest(), data, repositorySubscriptionForActor),
    ),
  )
