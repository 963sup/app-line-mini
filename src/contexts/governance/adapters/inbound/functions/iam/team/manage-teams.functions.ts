import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageTeamsContract } from '../../../../../contracts/organization-team-manage-teams.contract.ts'
import { manageTeamsForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const manageTeams = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageTeamsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageTeamsContract.output,
      await withPrincipal(getRequest(), data, manageTeamsForActor),
    ),
  )
