import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { searchResourcesContract } from '../../../../../contracts/iam-search-search-resources.contract.ts'
import { searchResourcesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(searchResourcesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      searchResourcesContract.output,
      await withPrincipal(getRequest(), data, searchResourcesForActor),
    ),
  )
