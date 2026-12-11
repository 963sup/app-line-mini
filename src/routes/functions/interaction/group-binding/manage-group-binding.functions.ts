import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { contract } from '../../../../contexts/interaction/contracts/operations/group-binding/manage-group-binding.contract.ts'
import { manageGroupBindingForActor } from '../../../../bootstrap/operations/interaction/group-binding/manage-group-binding.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(contract, data),
      await withPrincipal(getRequest(), data, manageGroupBindingForActor),
    ),
  )
