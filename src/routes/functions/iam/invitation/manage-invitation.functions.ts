import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { manageInvitationContract } from '../../../../contexts/governance/iam/contracts/operations/invitation/manage-invitation.contract.ts'
import { writeInvitationForActor } from '../../../../bootstrap/operations/iam/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const manageInvitation = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageInvitationContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageInvitationContract, data),
      await withPrincipal(getRequest(), data, writeInvitationForActor),
    ),
  )
