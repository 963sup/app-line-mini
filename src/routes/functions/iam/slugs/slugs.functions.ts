import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { slugsContract } from '../../../../contexts/governance/organization/contracts/operations/slugs/slugs.contract.ts'
import { slugsForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(slugsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(slugsContract, data),
      await withPrincipal(getRequest(), data, slugsForActor),
    ),
  )
