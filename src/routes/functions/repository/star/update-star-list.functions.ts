import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { updateStarListContract } from '../../../../contexts/collaboration/repository/contracts/operations/star/update-star-list.contract.ts'
import { updateStarListForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const updateList = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(updateStarListContract.input))
  .handler(async ({ data }) =>
    v.parse(
      updateStarListContract.output,
      await withPrincipal(getRequest(), data, updateStarListForActor),
    ),
  )
