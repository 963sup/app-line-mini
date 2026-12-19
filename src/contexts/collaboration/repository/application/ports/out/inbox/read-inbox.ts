import type { InboxFilter, InboxPage } from '../../../../contracts/index.ts'

export type ReadInbox = (filter?: InboxFilter) => Promise<InboxPage>
