import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../../../../../core/operation/operation-contract.core.ts'
import { operationResponse } from '../../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { disbursementContract } from '../../../../../../contracts/resource-disbursement-disbursement.contract.ts'
import { disbursementForActor } from '../../../../../../../../bootstrap/operations/finance/finance-public.server.ts'
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'

/** Authenticated Finance disbursement operations; no UI or session-shell dependency. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(disbursementContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(disbursementContract, data),
      await withPrincipal(getRequest(), data, disbursementForActor),
    ),
  )
