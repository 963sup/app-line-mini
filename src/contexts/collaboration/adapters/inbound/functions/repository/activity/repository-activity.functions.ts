import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { repositoryActivityContract } from '../../../../../contracts/repository-activity-repository-activity.contract.ts'
import { performActivity } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const repositoryActivity = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(repositoryActivityContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(repositoryActivityContract, data),
      await withPrincipal(getRequest(), data, performActivity),
    ),
  )
