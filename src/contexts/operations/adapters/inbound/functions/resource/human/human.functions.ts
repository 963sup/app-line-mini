import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { humanContract } from '../../../../../contracts/workforce-human-human.contract.ts'
import { repositoryHumanActionForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const humanParticipation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(humanContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(humanContract, data),
      await withPrincipal(getRequest(), data, repositoryHumanActionForActor),
    ),
  )
