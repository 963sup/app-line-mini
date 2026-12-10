import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { resourceFields } from '../../../../core/resource/input.ts'
import { isOwnerAccountId } from '../../../../contexts/account/contracts/client.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { readGovernanceForActor } from '../../../../bootstrap/operations/account/governance/read-governance.server.ts'
export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: unknown) => {
    const data = resourceFields(input, ['accountId', 'subject'])
    if (!isOwnerAccountId(data.accountId)) throw Error('無效帳戶')
    return data
  })
  .handler(({ data }) => withPrincipal(getRequest(), data, readGovernanceForActor))
