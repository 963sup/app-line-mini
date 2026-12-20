import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../../../../../core/operation/operation-contract.core.ts'
import { operationResponse } from '../../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { budgetContract } from '../../../../../../contracts/resource-budget-budget.contract.ts'
import { budgetForActor } from '../../../../../../../../bootstrap/operations/finance/finance-public.server.ts'
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'

/** Authenticated Finance budget operations; no UI or session-shell dependency. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(budgetContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(budgetContract, data),
      await withPrincipal(getRequest(), data, budgetForActor),
    ),
  )
