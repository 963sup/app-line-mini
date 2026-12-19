import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { setNoticeStateContract } from '../../../../contexts/communication/notification/contracts/operations/inbox/set-notice-state.contract.ts'
import { setNoticeStateForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setNoticeStateContract.input))
  .handler(async ({ data }) =>
    v.parse(
      setNoticeStateContract.output,
      await withPrincipal(getRequest(), data, setNoticeStateForActor),
    ),
  )
