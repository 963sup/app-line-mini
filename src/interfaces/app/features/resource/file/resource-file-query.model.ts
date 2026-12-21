import { refreshFamilies } from '../../../query/query-refresh.model'
import { scopedOperations } from '../../../query/query-policy.model'
import { useRepositoryScope } from '../../../query/query-repository-scope.model'
import { useQueryClient } from '@tanstack/react-query'
import { run as readFiles } from '../../../../../contexts/operations/adapters/inbound/functions/resource/information/file/read-files.functions'
import { run as writeFile } from '../../../../../contexts/operations/adapters/inbound/functions/resource/information/file/write-file.functions'

const { useView, useCommand } = scopedOperations<
  'files' | 'revisions',
  'file.publish' | 'file.extract'
>(useRepositoryScope)
export { useCommand as useFileCommand }

export type Scope = { subject: string; repositoryId: string }

const fileScope = ({ subject, repositoryId }: Scope) =>
  ['repository.files', subject, repositoryId] as const

/** Shared file summary and immutable revision queries within the active repository. */
export function useFileQuery(scope: Scope, fileId?: string, enabled = true) {
  return useView(fileId === undefined ? 'files' : 'revisions', {
    enabled,
    queryKey: [...fileScope(scope), fileId ?? null],
    queryFn: async ({ signal }) => {
      const result = await readFiles({ data: { ...scope, fileId }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

/** Publish within the active session and reconcile the original repository. */
export function useFilePublication(scope: Scope) {
  const client = useQueryClient()
  return useCommand('file.publish', {
    mutationFn: async (data: FormData) => {
      data.set('expectedSubject', scope.subject)
      data.set('repositoryId', scope.repositoryId)
      const result = await writeFile({ data })
      if (result.status !== 'ok') throw result
    },
    // A lost response can follow a committed revision, and a conflict can reveal a newer one.
    onSettled: () => refreshFamilies(client, [fileScope(scope)]),
  })
}
