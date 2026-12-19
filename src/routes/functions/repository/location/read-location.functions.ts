import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { readLocationForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { readLocationContract } from '../../../../contexts/collaboration/repository/contracts/operations/location/read-location.contract.ts'

export const readRepositoryLocation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readLocationContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readLocationContract.output,
      await withPrincipal(getRequest(), data, (actor, input) =>
        readLocationForActor(actor, input, getRequest().signal),
      ),
    ),
  )
