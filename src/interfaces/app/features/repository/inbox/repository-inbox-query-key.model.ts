import type { InboxFilter } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { inboxQueryIdentity } from '../../../../../contexts/communication/contracts/notification-read-inbox-input.schema.ts'
import { notificationScope } from '../repository-query-keys.model.ts'

/** Source-owned semantic identity; keep the public notification prefix dependency-free. */
export const inboxKey = (subject: string, filter: InboxFilter) =>
  [...notificationScope(subject), inboxQueryIdentity(subject, filter)] as const
