import { manageAccessContract } from '../../../../../contexts/collaboration/contracts/repository-access-manage-access.contract'
import { manageAccess } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/access/manage-access.functions'
import { queryOptions } from '@tanstack/react-query'
import * as v from 'valibot'
import { repositoryKeys } from '../repository-query-keys.model'

type AccessRequest = v.InferOutput<typeof manageAccessContract.input>

/** Revalidate the selected response before exposing it to the caller. */
export type AccessResult<TAction extends keyof typeof manageAccessContract.actions> = v.InferOutput<
  (typeof manageAccessContract.actions)[TAction]['output']
> & { status: 'ok' }

/** Submit the current policy or named grant request. Only reads receive an abort signal. */
export async function submitAccess<T extends AccessRequest>(
  command: T,
  signal?: AbortSignal,
): Promise<AccessResult<T['action']>> {
  const response = await manageAccess({ data: command, signal })
  const result = v.parse(manageAccessContract.outputFor(command), response)
  if (result.status !== 'ok') throw result
  return result as AccessResult<T['action']>
}

export function repositoryAccessOptions(subject: string, ownerId: string, repositoryId: string) {
  return queryOptions({
    queryKey: [...repositoryKeys.access(subject, ownerId), repositoryId],
    queryFn: ({ signal }) =>
      submitAccess({ action: 'inspect-direct', ownerId, repositoryId }, signal),
  })
}
