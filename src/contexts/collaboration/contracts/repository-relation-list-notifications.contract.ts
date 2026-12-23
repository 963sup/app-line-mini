import * as v from 'valibot'
import { minimalRepository } from './repository-projection-fields.schema.ts'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { date, flag, text } from './repository-relation.schema.ts'

export const listNotificationsContract = {
  operationId: 'repository.relation.listNotifications',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/notifications', status: 200 },
  input: v.strictObject({
    ...pagination,
    all: flag,
    is_done: flag,
    participating: flag,
    since: date,
    before: date,
  }),
  output: v.union([
    v.array(
      v.object({
        id: text,
        repository: minimalRepository,
        url: text,
        subscription_url: text,
        last_read_at: v.nullable(v.pipe(v.string(), v.isoTimestamp())),
        unread: v.boolean(),
        reason: v.string(),
        updated_at: text,
        subject: v.object({ title: v.string(), type: text, url: text, latest_comment_url: text }),
      }),
    ),
    failure,
  ]),
} as const
