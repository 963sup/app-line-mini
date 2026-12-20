import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Alert, AlertDescription } from '@/interfaces/shadcn/components/ui/alert'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/interfaces/shadcn/components/ui/card'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from '@/interfaces/shadcn/components/ui/item'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useProjectRepositoryLink } from '@/interfaces/app/features/project/project-public.entry'
import type { Project } from '@/interfaces/app/features/project/project-public.entry'
import { useRepositoryList } from '@/interfaces/app/features/repository/repository-public.entry'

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
  const { changeLink, isPending, isError, error } = useProjectRepositoryLink(subject, ownerId)
  return (
    <Card role="region" aria-label={m.linked_repositories()} size="sm">
      <CardHeader>
        <CardTitle>
          <h3>{m.linked_repositories()}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {directory.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{failureText(directory.error)}</AlertDescription>
          </Alert>
        ) : !directory.data ? (
          <p role="status">{m.loading_repositories_zh()}</p>
        ) : !directory.data.repositories.length ? (
          <p>{m.owner_no_repositories()}</p>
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
                      disabled={isPending || repo.archived || project.lifecycle?.closed}
                      aria-label={
                        linked
                          ? m.unlink_repository_named({ name: repo.name })
                          : m.link_repository_named({ name: repo.name })
                      }
                      onClick={() =>
                        changeLink({
                          projectId: project.id,
                          repositoryId: repo.id,
                          action: linked ? 'unlink' : 'link',
                        })
                      }
                    >
                      {linked ? m.unlink() : m.link()}
                    </Button>
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        )}
        {isError && (
          <Alert variant="destructive">
            <AlertDescription>{failureText(error)}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
