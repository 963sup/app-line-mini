import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readInvitationsContract } from '../../../../contexts/governance/iam/contracts/operations/invitation/read-invitations.contract.ts'
import { readInvitationsForActor } from '../../../../bootstrap/operations/iam/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const listInvitations = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readInvitationsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readInvitationsContract.output,
      await withPrincipal(getRequest(), data, readInvitationsForActor),
    ),
  )
