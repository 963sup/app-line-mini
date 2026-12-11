import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/star/read-star-lists.contract.ts'
import { readStarListsForActor } from '../../../../bootstrap/operations/repository/star/set-star.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readLists = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, readStarListsForActor)),
  )
