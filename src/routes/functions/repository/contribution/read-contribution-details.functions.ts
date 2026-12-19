import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readContributionDetailsContract } from '../../../../contexts/collaboration/repository/contracts/operations/contribution/read-contribution-details.contract.ts'
import { contributionDetailsForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readDetails = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readContributionDetailsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readContributionDetailsContract.output,
      await withPrincipal(getRequest(), data, contributionDetailsForActor),
    ),
  )
