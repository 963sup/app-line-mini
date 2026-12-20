import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Link } from '@tanstack/react-router'
import { HomePage } from './global-home.page'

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
        <Link className="text-sm underline" to="/tasks">
          {m.view_all()}
        </Link>
      }
    />
  )
}
