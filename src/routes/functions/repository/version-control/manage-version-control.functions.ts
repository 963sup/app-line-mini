import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/version-control/manage-version-control.contract.ts'
import { manageVersionControlForActor } from '../../../../bootstrap/operations/repository/version-control/manage-version-control.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

/** The formal RPC boundary uses the same source contract and verified session. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, manageVersionControlForActor)),
  )
