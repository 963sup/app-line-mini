import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { manageDraftForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { manageDraftContract } from '../../../../../contracts/project-item-manage-draft.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageDraftContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageDraftContract.output,
      await withPrincipal(getRequest(), data, manageDraftForActor),
    ),
  )
