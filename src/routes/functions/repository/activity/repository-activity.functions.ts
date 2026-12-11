import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/activity/repository-activity.contract.ts'
import { repositoryActivityForActor } from '../../../../bootstrap/operations/repository/activity/repository-activity.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const repositoryActivity = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(contract, data),
      await withPrincipal(getRequest(), data, repositoryActivityForActor),
    ),
  )
