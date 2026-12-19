import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readOwnActiveContract } from '../../../../contexts/collaboration/repository/contracts/operations/activity/read-own-active.contract.ts'
import { readOwnRepositoryActivity } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readOwnActiveActivity = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readOwnActiveContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readOwnActiveContract.output,
      await withPrincipal(getRequest(), data, readOwnRepositoryActivity),
    ),
  )
