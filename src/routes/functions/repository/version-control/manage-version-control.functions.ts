import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { manageVersionControlContract } from '../../../../contexts/collaboration/repository/contracts/operations/version-control/manage-version-control.contract.ts'
import { manageVersionControlForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

/** The formal RPC boundary uses the same source contract and verified session. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageVersionControlContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageVersionControlContract.output,
      await withPrincipal(getRequest(), data, manageVersionControlForActor),
    ),
  )
