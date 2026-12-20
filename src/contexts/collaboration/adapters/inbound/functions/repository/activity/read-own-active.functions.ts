import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readOwnActiveContract } from '../../../../../contracts/repository-activity-read-own-active.contract.ts'
import { readOwnRepositoryActivity } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readOwnActiveActivity = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readOwnActiveContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readOwnActiveContract.output,
      await withPrincipal(getRequest(), data, readOwnRepositoryActivity),
    ),
  )
