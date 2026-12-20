import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { manageViewsForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { manageViewsContract } from '../../../../../contracts/project-view-manage-views.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageViewsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageViewsContract.output,
      await withPrincipal(getRequest(), data, manageViewsForActor),
    ),
  )
