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
          工作區程式庫
        </Button>
      )}
      projectsLink={(ownerId) => (
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link to="/projects/$ownerId" params={{ ownerId }} />}
        >
          工作區專案
        </Button>
      )}
      starsLink={
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link to="/profile" search={{ tab: 'stars' }} />}
        >
          我的星標
        </Button>
      }
      toolsLink={
        <Button nativeButton={false} variant="outline" render={<Link to="/tools" />}>
          開啟業務工具
        </Button>
      }
    />
  )
}
