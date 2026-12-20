import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readStarListsContract } from '../../../../../contracts/repository-star-read-star-lists.contract.ts'
import { readStarListsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readLists = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readStarListsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readStarListsContract.output,
      await withPrincipal(getRequest(), data, readStarListsForActor),
    ),
  )
