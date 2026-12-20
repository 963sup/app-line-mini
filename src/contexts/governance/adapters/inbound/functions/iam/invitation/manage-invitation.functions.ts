import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { manageInvitationContract } from '../../../../../contracts/iam-invitation-manage-invitation.contract.ts'
import { writeInvitationForActor } from '../../../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const manageInvitation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageInvitationContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageInvitationContract, data),
      await withPrincipal(getRequest(), data, writeInvitationForActor),
    ),
  )
