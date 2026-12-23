import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import type {
  AddressTarget,
  PublicAddress,
} from '../../../../../contexts/governance/contracts/organization-client.api'

import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/addresses/list-addresses.functions'
import { addressBatch } from './account-address-batch.model'
import { addressScope } from '../account-query-keys.model'

const clients = new WeakMap<QueryClient, ReturnType<typeof addressBatch>>()

/** The session query client deduplicates identical links and owns their lifetime. */
export function usePublicAddress(subject: string | undefined, target: AddressTarget) {
  const client = useQueryClient()
  const ownerId = 'ownerId' in target ? target.ownerId : target.id
  const query = useQuery({
    queryKey: [...addressScope(subject ?? '', ownerId), target.kind, target.id],
    enabled: !!subject,
    queryFn: ({ signal }) => {
      if (!subject) return null
      let load = clients.get(client)
      if (!load) {
        load = addressBatch(async (inputSubject, targets) => {
          const response = await run({ data: { subject: inputSubject, targets } })
          return response.status === 'ok' ? response.addresses : []
        })
        clients.set(client, load)
      }
      return load(subject, target, signal)
    },
  })
  return query.data
}

/** The authenticated shell supplies this observer without loading Query on guest routes. */
export function AddressObserver({
  subject,
  target,
  children,
}: {
  subject: string
  target: AddressTarget
  children: (address: PublicAddress | null | undefined) => ReactNode
}) {
  return children(usePublicAddress(subject, target))
}
export { UserNameContext } from '../../../query/query-user-name.view'
