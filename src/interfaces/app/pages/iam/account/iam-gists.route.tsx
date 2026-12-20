import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Gists } from '../../../features/account/account-public.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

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
        onSelect={(nextGist) =>
          void navigate({
            search: (previous) => ({
              ...previous,
              gist: nextGist,
              owner: nextGist ? (owner ?? subject) : owner,
            }),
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
