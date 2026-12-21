import type {
  LineBindingInput,
  WorkChange,
} from '../../../../../contexts/communication/contracts/channel-client.api'
import type { ResourceScope } from '../../../../../contexts/governance/contracts/iam-client.api'

type GroupInput =
  | LineBindingInput
  | { action: 'group-resources'; groupId: string; work: boolean }
  | { action: 'group-work'; groupId: string; resource: ResourceScope; change?: WorkChange }
  | { action: `conversation-${string}`; groupId: string; resource: ResourceScope }

/** Send a group request for the original actor. Only cancellable reads pass an abort signal. */
export async function groupRequest(subject: string, input: GroupInput, signal?: AbortSignal) {
  const response = await fetch('/api/line/group-notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, expectedSubject: subject }),
    signal,
  })
  if (!response.ok) throw response
  return response
}

/** Match binding changes to all affected list variants and the original work detail. */
export const groupKeys = {
  resources: (subject: string, groupId: string) => ['line.resources', subject, groupId] as const,
  work: (subject: string, groupId: string, resource: ResourceScope) =>
    ['line.work', subject, groupId, resource] as const,
}

/** Never resume a group command automatically after the requesting session has changed. */
export const groupMutationPolicy = { retry: false, networkMode: 'always', gcTime: 0 } as const
