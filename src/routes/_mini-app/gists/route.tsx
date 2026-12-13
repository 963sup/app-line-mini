import * as navMsg from '@/app/i18n/generated/messages.js'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Gists } from '../../../app/features/account'
import { useMiniAppContext } from '../../../app/layouts/workspace/workspace-context'

export const Route = createFileRoute('/_mini-app/gists')({
  validateSearch: (raw): { owner?: string; gist?: string } => ({
    owner:
      typeof raw.owner === 'string' &&
      /^[^/]{1,128}$/.test(raw.owner) &&
      raw.owner !== '.' &&
      raw.owner !== '..'
        ? raw.owner
        : undefined,
    gist: typeof raw.gist === 'string' && /^[a-f0-9-]{36}$/i.test(raw.gist) ? raw.gist : undefined,
  }),
  component: GistsRoute,
})

function GistsRoute() {
  const session = useMiniAppContext()
  const { owner, gist } = Route.useSearch()
  const navigate = Route.useNavigate()
  if (!session) return null
  const subject = session.account.id
  return (
    <>
      <h1>{navMsg.gists()}</h1>
      <Gists
        key={JSON.stringify([subject, owner ?? subject])}
        subject={subject}
        owner={owner ?? subject}
        selectedId={gist}
        onSelect={(gist) =>
          void navigate({
            search: (previous) => ({ ...previous, gist, owner: gist ? (owner ?? subject) : owner }),
          })
        }
        renderAll={() => (
          <Link className="w-fit underline" to="/gists" search={{ owner }}>
            All gists
          </Link>
        )}
        renderProfile={(id, name) =>
          id === subject ? (
            <Link className="min-w-0 wrap-anywhere hover:underline" to="/profile">
              {name}
            </Link>
          ) : (
            <Link
              className="min-w-0 wrap-anywhere hover:underline"
              to="/profile/$accountId"
              params={{ accountId: id }}
            >
              {name}
            </Link>
          )
        }
        renderGistLink={(entry) => (
          <Link
            className="wrap-anywhere hover:underline"
            to="/gists"
            search={{ owner: owner ?? subject, gist: entry.id }}
          >
            {entry.title}
          </Link>
        )}
      />
    </>
  )
}
