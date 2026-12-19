import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { changeUsernameContract } from '../../../../contexts/governance/organization/contracts/operations/username/change-username.contract.ts'
import { changeUsernameForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(changeUsernameContract.input))
  .handler(async ({ data }) =>
    v.parse(
      changeUsernameContract.output,
      await withPrincipal(getRequest(), data, changeUsernameForActor),
    ),
  )
