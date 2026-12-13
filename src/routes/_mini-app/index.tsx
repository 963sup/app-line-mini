import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { WorkspaceHomePage } from '../../app/pages/workspace/home-page'

export const Route = createFileRoute('/_mini-app/')({
  beforeLoad: ({ location }) => {
    const params = new URLSearchParams(location.searchStr)
    const view = params.get('view')
    if (view === 'dashboard' || view === 'notifications' || view === 'profile') {
      params.delete('view')
      throw redirect({
        href:
          '/' +
          view +
          (params.size ? '?' + params : '') +
          (location.hash ? '#' + location.hash : ''),
        replace: true,
      })
    }
  },
  component: RoutePage,
})

function RoutePage() {
  return (
    <WorkspaceHomePage
      repositoriesLink={(ownerId) => (
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link to="/repositories/$ownerId" params={{ ownerId }} />}
        >
          {m.workspace_repositories()}
        </Button>
      )}
      projectsLink={(ownerId) => (
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link to="/projects/$ownerId" params={{ ownerId }} />}
        >
          {m.workspace_projects()}
        </Button>
      )}
      starsLink={
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link to="/profile" search={{ tab: 'stars' }} />}
        >
          {m.my_stars()}
        </Button>
      }
      toolsLink={
        <Button nativeButton={false} variant="outline" render={<Link to="/tools" />}>
          {m.open_business_tools()}
        </Button>
      }
    />
  )
}
