import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { createFileRoute, Link } from '@tanstack/react-router'
import { HomePage } from '../../../app/pages/global/home-page'

export const Route = createFileRoute('/_mini-app/home')({ component: RoutePage })

function RoutePage() {
  return (
    <HomePage
      repositoriesLink={(ownerId) => (
        <Button
          nativeButton={false}
          variant="outline"
          className="min-h-11"
          render={<Link to="/repositories/$ownerId" params={{ ownerId }} />}
        >
          {m.workspace_repositories()}
        </Button>
      )}
      projectsLink={(ownerId) => (
        <Button
          nativeButton={false}
          variant="outline"
          className="min-h-11"
          render={<Link to="/projects/$ownerId" params={{ ownerId }} />}
        >
          {m.workspace_projects()}
        </Button>
      )}
      starsLink={
        <Button
          nativeButton={false}
          variant="outline"
          className="min-h-11"
          render={<Link to="/profile" search={{ tab: 'stars' }} />}
        >
          {m.my_stars()}
        </Button>
      }
      dailyLinks={
        <>
          <Button
            nativeButton={false}
            variant="outline"
            className="min-h-11"
            render={<Link to="/tools/calendar" />}
          >
            {m.schedule()}
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            className="min-h-11"
            render={<Link to="/tools/tasks" />}
          >
            {m.tasks()}
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            className="min-h-11"
            render={<Link to="/notifications" />}
          >
            {m.notifications()}
          </Button>
        </>
      }
      toolsLink={
        <Button
          nativeButton={false}
          variant="outline"
          className="min-h-11"
          render={<Link to="/tools" />}
        >
          {m.open_business_tools()}
        </Button>
      }
    />
  )
}
