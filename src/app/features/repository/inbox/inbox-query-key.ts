import type { InboxFilter } from '../../../../contexts/collaboration/repository/contracts/client'
import { inboxQueryIdentity } from '../../../../contexts/communication/notification/contracts/operations/inbox/read-inbox.input.ts'
import { notificationScope } from '../query-keys.ts'

/** Source-owned semantic identity; keep the public notification prefix dependency-free. */
export const inboxKey = (subject: string, filter: InboxFilter) =>
  [...notificationScope(subject), inboxQueryIdentity(subject, filter)] as const
