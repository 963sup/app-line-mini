import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { gistsContract } from '../../../../contexts/collaboration/gist/contracts/operations/gists/gists.contract.ts'
import { gistsForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(gistsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(gistsContract, data),
      await withPrincipal(getRequest(), data, gistsForActor),
    ),
  )
