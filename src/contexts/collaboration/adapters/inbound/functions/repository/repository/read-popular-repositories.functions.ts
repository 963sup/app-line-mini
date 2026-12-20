import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readPopularRepositoriesContract } from '../../../../../contracts/repository-read-popular-repositories.contract.ts'
import { readPopularRepositoryProjectionForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readPopularRepositories = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readPopularRepositoriesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readPopularRepositoriesContract.output,
      await withPrincipal(getRequest(), data, readPopularRepositoryProjectionForActor),
    ),
  )
