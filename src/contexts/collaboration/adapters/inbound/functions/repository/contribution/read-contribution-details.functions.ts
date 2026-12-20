import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readContributionDetailsContract } from '../../../../../contracts/repository-contribution-read-contribution-details.contract.ts'
import { contributionDetailsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readDetails = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readContributionDetailsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readContributionDetailsContract.output,
      await withPrincipal(getRequest(), data, contributionDetailsForActor),
    ),
  )
