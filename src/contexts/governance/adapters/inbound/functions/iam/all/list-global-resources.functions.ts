import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { listGlobalResourcesContract } from '../../../../../contracts/iam-all-list-global-resources.contract.ts'
import { listGlobalResourcesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(listGlobalResourcesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      listGlobalResourcesContract.output,
      await withPrincipal(getRequest(), data, listGlobalResourcesForActor),
    ),
  )
