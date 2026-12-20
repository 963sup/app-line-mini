import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { manageGroupBindingContract } from '../../../../../contracts/channel-ownership-manage-group-binding.contract.ts'
import { manageGroupBindingForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageGroupBindingContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageGroupBindingContract, data),
      await withPrincipal(getRequest(), data, manageGroupBindingForActor),
    ),
  )
