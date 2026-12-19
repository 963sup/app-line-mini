import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { discussionAnnouncementReadContract } from '../../../../contexts/communication/notification/contracts/operations/read-receipt/discussion-announcement-read.contract.ts'
import { discussionAnnouncementReadForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(discussionAnnouncementReadContract.input))
  .handler(async ({ data }) =>
    v.parse(
      discussionAnnouncementReadContract.output,
      await withPrincipal(getRequest(), data, discussionAnnouncementReadForActor),
    ),
  )
