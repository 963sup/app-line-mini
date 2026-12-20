import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { updateStarListContract } from '../../../../../contracts/repository-star-update-star-list.contract.ts'
import { updateStarListForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const updateList = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(updateStarListContract.input))
  .handler(async ({ data }) =>
    v.parse(
      updateStarListContract.output,
      await withPrincipal(getRequest(), data, updateStarListForActor),
    ),
  )
