import type { ResourceView } from '../../../../contexts/governance/contracts/iam-client.api'

export const accountDirectoryScope = (subject: string) =>
  ['account.list-my-accounts', subject] as const

export {
  accountManagementScope,
  addressScope,
  accountLookupOperations,
} from '../../query/query-address-scope.model'

export const resourceDirectoryScope = (subject: string) => ['account.resources', subject] as const
export const searchScope = (subject: string, ownerId: string | null) =>
  [...resourceDirectoryScope(subject), 'search', ownerId] as const
export const resourceListKey = (subject: string, view: ResourceView, cursor: string | undefined) =>
  [...resourceDirectoryScope(subject), 'all', view, cursor] as const
