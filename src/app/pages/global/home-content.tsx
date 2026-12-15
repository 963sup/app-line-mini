import { RepositoryLink } from '../../layouts/mini-app/resource-navigation'
import * as m from '@/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import { HomePage } from './home-page'

export default function HomeContent({ workspace, team }: { workspace?: string; team?: string }) {
  return (
    <HomePage
      renderHit={(hit) =>
        hit.kind === 'issue' ? (
          <RepositoryLink section="issues" params={hit}>
            {hit.title}
          </RepositoryLink>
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
    />
  )
}
