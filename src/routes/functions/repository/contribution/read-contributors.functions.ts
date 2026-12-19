import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readContributorsContract } from '../../../../contexts/collaboration/repository/contracts/operations/contribution/read-contributors.contract.ts'
import { repositoryContributors } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readContributors = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readContributorsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readContributorsContract.output,
      await withPrincipal(getRequest(), data, repositoryContributors),
    ),
  )
