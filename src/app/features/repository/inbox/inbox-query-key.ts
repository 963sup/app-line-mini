import type { InboxFilter } from '../../../../contexts/repository/contracts/client'
import { inboxQueryIdentity } from '../../../../contexts/repository/contracts/operations/inbox/read-inbox.input.ts'
import { notificationScope } from '../query-keys.ts'

/** Source-owned semantic identity; keep the public notification prefix dependency-free. */
export const inboxKey = (subject: string, filter: InboxFilter) =>
  [...notificationScope(subject), inboxQueryIdentity(subject, filter)] as const
