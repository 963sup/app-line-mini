import { useGlobalResourcePage as usePage } from '../../features/account/resources'
import { useSourceUpdates } from '../../features/repository/live'
import type { Source } from '../../features/repository/live'

export function useGlobalResourcePage(...args: Parameters<typeof usePage>) {
  const [subject, view] = args
  const { query, key } = usePage(...args)
  const sources: Array<Source> = []
  for (const id of query.data?.owners ?? [])
    sources.push({ channel: view.kind === 'project' ? 'projects' : 'repositories', id })
  for (const id of query.data?.repositories ?? []) {
    sources.push({ channel: 'metadata', id })
    if (view.kind !== 'repository') sources.push({ channel: 'collaboration', id })
  }
  useSourceUpdates(subject, sources, key, query.data?.readStartedAt)
  return query
}
