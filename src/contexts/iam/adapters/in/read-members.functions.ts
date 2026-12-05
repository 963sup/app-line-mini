import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../composition/auth.server'
import { operationResponse } from '../../../../integrations/http/server-function-middleware'
import { isOwnerAccountId, isTeamId } from '../../../account/contracts/index'
import { perform } from '../../composition/read-members.server'

export const readMembers = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: { accountId: string; teamId?: string }) => {
    if (!isOwnerAccountId(input.accountId) || (input.teamId !== undefined && !isTeamId(input.teamId)))
      throw new Error('無效成員範圍')
    return input
  })
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, perform),
  )
