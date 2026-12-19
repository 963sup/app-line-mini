import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readStarListsContract } from '../../../../contexts/collaboration/repository/contracts/operations/star/read-star-lists.contract.ts'
import { readStarListsForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readLists = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readStarListsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readStarListsContract.output,
      await withPrincipal(getRequest(), data, readStarListsForActor),
    ),
  )
