import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { repositoryActivityContract } from '../../../../contexts/collaboration/repository/contracts/operations/activity/repository-activity.contract.ts'
import { performActivity } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const repositoryActivity = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(repositoryActivityContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(repositoryActivityContract, data),
      await withPrincipal(getRequest(), data, performActivity),
    ),
  )
