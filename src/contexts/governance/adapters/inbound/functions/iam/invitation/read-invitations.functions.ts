import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readInvitationsContract } from '../../../../../contracts/iam-invitation-read-invitations.contract.ts'
import { readInvitationsForActor } from '../../../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const listInvitations = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readInvitationsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readInvitationsContract.output,
      await withPrincipal(getRequest(), data, readInvitationsForActor),
    ),
  )
