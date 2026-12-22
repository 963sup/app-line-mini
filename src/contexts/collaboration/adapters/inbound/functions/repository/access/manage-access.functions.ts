import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageAccessContract } from '../../../../../contracts/repository-access-manage-access.contract.ts'
import { manageAccessForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const manageAccess = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageAccessContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageAccessContract.outputFor(data),
      await withPrincipal(getRequest(), data, manageAccessForActor),
    ),
  )
