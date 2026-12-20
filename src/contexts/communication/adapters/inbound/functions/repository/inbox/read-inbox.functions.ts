import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { readInboxContract } from '../../../../../contracts/notification-inbox-read-inbox.contract.ts'
import { readInboxForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readInboxContract.input))
  .handler(async ({ data }) =>
    v.parse(readInboxContract.output, await withPrincipal(getRequest(), data, readInboxForActor)),
  )
