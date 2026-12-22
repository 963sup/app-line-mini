import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageOwnersContract } from '../../../../../contracts/organization-ownership-manage-owners.contract.ts'
import { manageOwnersForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const manageOwners = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageOwnersContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageOwnersContract.outputFor(data),
      await withPrincipal(getRequest(), data, manageOwnersForActor),
    ),
  )
