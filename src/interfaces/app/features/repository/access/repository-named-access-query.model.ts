import { postJson } from '../../../../../infrastructure/http/request/http-json-client.browser'
import { queryOptions } from '@tanstack/react-query'
import type * as v from 'valibot'
import type { manageAccessContract } from '../../../../../contexts/collaboration/contracts/repository-access-manage-access.contract'
import { repositoryKeys } from '../repository-query-keys.model'

type AccessRequest = v.InferOutput<typeof manageAccessContract.input>

/** The HTTP endpoint validates the selected output and maps each rejection to a non-2xx response. */
export type AccessResult<TAction extends keyof typeof manageAccessContract.actions> = v.InferOutput<
  (typeof manageAccessContract.actions)[TAction]['output']
> & { status: 'ok' }

/** Submit the current policy or named grant request. Only reads receive an abort signal. */
export async function submitAccess<T extends AccessRequest>(
  command: T,
  signal?: AbortSignal,
): Promise<AccessResult<T['action']>> {
  const response = await postJson('/api/repository/manage-access', command, signal)
  return response.json()
}

export function repositoryAccessOptions(subject: string, ownerId: string, repositoryId: string) {
  return queryOptions({
    queryKey: [...repositoryKeys.access(subject, ownerId), repositoryId],
    queryFn: ({ signal }) =>
      submitAccess({ action: 'inspect-direct', ownerId, repositoryId }, signal),
  })
}
