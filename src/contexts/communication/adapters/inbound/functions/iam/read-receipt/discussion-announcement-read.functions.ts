import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { discussionAnnouncementReadContract } from '../../../../../contracts/notification-read-receipt-discussion-announcement-read.contract.ts'
import { discussionAnnouncementReadForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(discussionAnnouncementReadContract.input))
  .handler(async ({ data }) =>
    v.parse(
      discussionAnnouncementReadContract.output,
      await withPrincipal(getRequest(), data, discussionAnnouncementReadForActor),
    ),
  )
