import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/star/update-star-list.contract.ts'
import { updateStarListForActor } from '../../../../bootstrap/operations/repository/star/set-star.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const updateList = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, updateStarListForActor)),
  )
