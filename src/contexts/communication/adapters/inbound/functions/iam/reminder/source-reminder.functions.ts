import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { sourceReminderContract } from '../../../../../contracts/notification-reminder-source-reminder.contract.ts'
import { sourceReminderForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(sourceReminderContract.input))
  .handler(async ({ data }) =>
    v.parse(
      sourceReminderContract.output,
      await withPrincipal(getRequest(), data, sourceReminderForActor),
    ),
  )
