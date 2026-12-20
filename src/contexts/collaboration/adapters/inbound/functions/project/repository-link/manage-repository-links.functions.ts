import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { manageRepositoryLinksForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { manageRepositoryLinksContract } from '../../../../../contracts/project-repository-link-manage-repository-links.contract.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageRepositoryLinksContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageRepositoryLinksContract.output,
      await withPrincipal(getRequest(), data, manageRepositoryLinksForActor),
    ),
  )
