import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware'
import { isOwnerAccountId, isTeamId } from '../../../../contexts/account/contracts/client'
import { readMembersForActor } from '../../../../bootstrap/operations/iam/membership/read-members.server'

export const readMembers = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: { accountId: string; teamId?: string }) => {
    if (
      !isOwnerAccountId(input.accountId) ||
      (input.teamId !== undefined && !isTeamId(input.teamId))
    )
      throw new Error('無效成員範圍')
    return input
  })
  .handler(({ data }) => withPrincipal(getRequest(), data, readMembersForActor))
