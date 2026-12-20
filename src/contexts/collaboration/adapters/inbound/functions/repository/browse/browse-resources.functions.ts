import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import * as v from 'valibot'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { browseResourcesContract } from '../../../../../contracts/repository-browse-browse-resources.contract.ts'
import { browseResourcesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(browseResourcesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      browseResourcesContract.output,
      await withPrincipal(getRequest(), data, browseResourcesForActor),
    ),
  )
