import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { humanContract } from '../../../../contexts/operations/workforce/contracts/operations/human/human.contract.ts'
import { repositoryHumanActionForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const humanParticipation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(humanContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(humanContract, data),
      await withPrincipal(getRequest(), data, repositoryHumanActionForActor),
    ),
  )
