import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { readLocationForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readLocationContract } from '../../../../../contracts/repository-location-read-location.contract.ts'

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
