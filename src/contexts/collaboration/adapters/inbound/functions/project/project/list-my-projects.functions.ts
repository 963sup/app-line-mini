import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { listMyProjectsContract } from '../../../../../contracts/project-list-my-projects.contract.ts'
import { listMyProjectsForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(listMyProjectsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      listMyProjectsContract.output,
      await withPrincipal(getRequest(), data, listMyProjectsForActor),
    ),
  )
