import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { manageGroupBindingContract } from '../../../../contexts/communication/channel/contracts/operations/ownership/manage-group-binding.contract.ts'
import { manageGroupBindingForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageGroupBindingContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageGroupBindingContract, data),
      await withPrincipal(getRequest(), data, manageGroupBindingForActor),
    ),
  )
