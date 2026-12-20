import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { setNoticeStateContract } from '../../../../../contracts/notification-inbox-set-notice-state.contract.ts'
import { setNoticeStateForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setNoticeStateContract.input))
  .handler(async ({ data }) =>
    v.parse(
      setNoticeStateContract.output,
      await withPrincipal(getRequest(), data, setNoticeStateForActor),
    ),
  )
