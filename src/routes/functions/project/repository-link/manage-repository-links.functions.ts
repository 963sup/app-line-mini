import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { manageRepositoryLinksForActor } from '../../../../bootstrap/operations/project/repository-link/manage-repository-links.server.ts'
import { contract } from '../../../../contexts/project/contracts/operations/repository-link/manage-repository-links.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => v.parse(contract.input, input))
  .handler(async ({ data }) =>
    v.parse(
      contract.output,
      await withPrincipal(getRequest(), data, manageRepositoryLinksForActor),
    ),
  )
