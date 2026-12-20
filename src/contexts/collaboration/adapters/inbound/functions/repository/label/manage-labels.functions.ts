import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageLabelsContract } from '../../../../../contracts/repository-label-manage-labels.contract.ts'
import { manageLabelsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageLabelsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageLabelsContract.output,
      await withPrincipal(getRequest(), data, manageLabelsForActor),
    ),
  )
