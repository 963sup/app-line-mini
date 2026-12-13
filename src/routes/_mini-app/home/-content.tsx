import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { Link } from '@tanstack/react-router'
import { HomePage } from '../../../app/pages/global/home-page'

export default function HomeContent({ workspace, team }: { workspace?: string; team?: string }) {
  return (
    <HomePage
      renderHit={(hit) =>
        hit.kind === 'issue' ? (
          <Link
            to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
            params={{
              ownerId: hit.ownerId,
              repositoryId: hit.repositoryId,
              issueNumber: String(hit.number),
            }}
          >
            {hit.title}
          </Link>
        ) : null
      }
      issuesLink={
        <Link
          className="text-sm underline"
          to="/browse/$section"
          params={{ section: 'issues' }}
          search={{ workspace, team, assigned: true, state: 'open' }}
        >
          {m.view_all()}
        </Link>
      }
      tasksLink={
        <Link className="text-sm underline" to="/tools/tasks">
          {m.view_all()}
        </Link>
      }
      calendarLink={
        <Link className="text-sm underline" to="/tools/calendar">
          {m.view_all()}
        </Link>
      }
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
          <Button
            nativeButton={false}
            variant="outline"
            className="min-h-11"
            render={<Link to="/reminders" />}
          >
            {m.reminders()}
          </Button>
          <Button
            nativeButton={false}
            variant="outline"
            className="min-h-11"
            render={<Link to="/tools/finance-approvals" />}
          >
            {m.approvals()}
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
