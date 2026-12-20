import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readContributorsContract } from '../../../../../contracts/repository-contribution-read-contributors.contract.ts'
import { repositoryContributors } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readContributors = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readContributorsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readContributorsContract.output,
      await withPrincipal(getRequest(), data, repositoryContributors),
    ),
  )
