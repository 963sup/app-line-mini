import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { disbursementContract } from '../../../../../contexts/operations/resource/contracts/operations/disbursement/disbursement.contract.ts'
import { disbursementForActor } from '../../../../../bootstrap/operations/finance/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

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
