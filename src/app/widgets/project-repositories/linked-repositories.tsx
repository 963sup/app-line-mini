import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert'
import { Button } from '@/shadcn/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card'
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from '@/shadcn/components/ui/item'
import { failureText } from '@/app/feedback/failure-text'
import { changeProjectRepositoryLink, projectKeys, type Project } from '@/app/features/project'
import { useRepositoryList } from '@/app/features/repository'

export function LinkedRepositories({
  project,
  subject,
  ownerId,
}: {
  project: Project
  subject: string
  ownerId: string
}) {
  const directory = useRepositoryList(subject, ownerId)
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: (command: { action: 'link' | 'unlink'; repositoryId: string }) =>
      changeProjectRepositoryLink({ ...command, projectId: project.id, subject }),
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) }),
  })
  return (
    <Card role="region" aria-label="連結的儲存庫" size="sm">
      <CardHeader>
        <CardTitle>
          <h3>連結的儲存庫</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {directory.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{failureText(directory.error)}</AlertDescription>
          </Alert>
        ) : !directory.data ? (
          <p role="status">載入儲存庫…</p>
        ) : !directory.data.repositories.length ? (
          <p>此擁有者尚無儲存庫。</p>
        ) : (
          <ItemGroup>
            {directory.data.repositories.map((repo) => {
              const linked = project.repositories.some((link) => link.id === repo.id)
              return (
                <Item key={repo.id} role="listitem" variant="outline" size="sm">
                  <ItemContent className="min-w-0">
                    <ItemTitle className="break-all">{repo.name}</ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      disabled={change.isPending || repo.archived || project.lifecycle?.closed}
                      aria-label={(linked ? '解除連結 ' : '連結 ') + repo.name}
                      onClick={() =>
                        change.mutate({ repositoryId: repo.id, action: linked ? 'unlink' : 'link' })
                      }
                    >
                      {linked ? '解除連結' : '連結'}
                    </Button>
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        )}
        {change.isError && (
          <Alert variant="destructive">
            <AlertDescription>{failureText(change.error)}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
