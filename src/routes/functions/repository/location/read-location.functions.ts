import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { readLocationForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/location/read-location.contract.ts'

export const readRepositoryLocation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => v.parse(contract.input, input))
  .handler(async ({ data }) =>
    v.parse(
      contract.output,
      await withPrincipal(getRequest(), data, (actor, input) =>
        readLocationForActor(actor, input, getRequest().signal),
      ),
    ),
  )
