import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/notification/contracts/operations/inbox/discussion-announcement-read.contract.ts'
import { discussionAnnouncementReadForActor } from '../../../../bootstrap/operations/notification/inbox/discussion-announcement-read.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      contract.output,
      await withPrincipal(getRequest(), data, discussionAnnouncementReadForActor),
    ),
  )
