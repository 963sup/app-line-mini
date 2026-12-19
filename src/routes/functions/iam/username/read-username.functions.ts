import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { readUsernameContract } from '../../../../contexts/governance/organization/contracts/operations/username/read-username.contract.ts'
import { readManagedUsername } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readUsernameContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readUsernameContract.output,
      await withPrincipal(getRequest(), data, readManagedUsername),
    ),
  )
