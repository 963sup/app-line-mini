import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { PanelsTopLeft } from 'lucide-react'
import { projectListOptions } from './project-queries'
import { CreateProjectForm } from './create-project-form'
import { failureText } from '../../../integrations/http/failure-text'

export function OwnerProjects({ ownerId, subject }: { ownerId: string; subject: string }) {
  const query = useQuery(projectListOptions(subject, ownerId))
  const [search, setSearch] = useState('is:open')
  const [sort, setSort] = useState('updated')
  const words = search.trim().toLowerCase().split(/\s+/)
  const state = words.find((w) => w === 'is:open' || w === 'is:closed')
  const term = words.filter((w) => w !== 'is:open' && w !== 'is:closed').join(' ')
  const all = (query.data?.projects ?? []).filter((p) => p.title.toLowerCase().includes(term))
  const rows = all
    .filter((p) => !state || !!p.lifecycle?.closed === (state === 'is:closed'))
    .sort((a, b) =>
      sort === 'name'
        ? a.title.localeCompare(b.title)
        : sort === 'newest'
          ? b.number - a.number
          : (b.updatedAt ?? 0) - (a.updatedAt ?? 0) || b.number - a.number,
    )
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-4">
      <h1 className="text-2xl font-semibold">Projects</h1>
      <div className="flex flex-wrap items-start gap-2">
        <input
          type="search"
          aria-label="Filter projects"
          className="min-w-40 flex-1 rounded-md border bg-background px-3 py-2"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter projects"
        />
        {(subject === ownerId || query.data?.canCreate) && (
          <CreateProjectForm ownerId={ownerId} subject={subject} label="New project" />
        )}
      </div>
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : query.isPending ? (
        <p role="status">載入專案中…</p>
      ) : (
        <section aria-label="Project list" className="overflow-hidden rounded-lg border">
          <header className="flex flex-wrap items-center gap-4 border-b bg-muted/50 p-4">
            {(['open', 'closed'] as const).map((status) => (
              <button
                key={status}
                aria-pressed={state === 'is:' + status}
                className={state === 'is:' + status ? 'font-semibold' : 'text-muted-foreground'}
                onClick={() => setSearch(['is:' + status, term].filter(Boolean).join(' '))}
              >
                {status === 'open' ? 'Open' : 'Closed'}{' '}
                <span className="rounded-full bg-muted px-2">
                  {all.filter((p) => !!p.lifecycle?.closed === (status === 'closed')).length}
                </span>
              </button>
            ))}
            <label className="ml-auto">
              Sort{' '}
              <select
                aria-label="Sort projects"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="updated">Last updated</option>
                <option value="newest">Newest</option>
                <option value="name">Name</option>
              </select>
            </label>
          </header>
          {rows.length === 0 && <p className="p-5">沒有符合條件的專案。</p>}
          <ul className="divide-y">
            {rows.map((p) => (
              <li key={p.id} className="flex items-start gap-3 px-4 py-5">
                <PanelsTopLeft size={18} aria-hidden="true" className="mt-1" />
                <div className="min-w-0 flex-1">
                  <Link
                    className="break-words font-semibold hover:underline"
                    to="/projects/$ownerId/$projectNumber"
                    params={{ ownerId, projectNumber: String(p.number) }}
                  >
                    {p.title}
                  </Link>
                  <span className="ml-2 rounded-full border px-2 text-xs">
                    {p.visibility?.visible ? 'Public' : 'Private'}
                  </span>
                  <p className="mt-1 text-sm text-muted-foreground">
                    #{p.number}{' '}
                    {p.updatedAt && (
                      <>
                        · updated on{' '}
                        <time dateTime={new Date(p.updatedAt).toISOString()}>
                          {new Date(p.updatedAt).toLocaleDateString()}
                        </time>
                      </>
                    )}
                  </p>
                </div>
                {(subject === ownerId || query.data?.canCreate) && (
                  <details>
                    <summary
                      aria-label={p.title + ' 操作'}
                      className="cursor-pointer list-none px-2"
                    >
                      •••
                    </summary>
                    <Link
                      to="/projects/$ownerId/$projectNumber/settings"
                      params={{ ownerId, projectNumber: String(p.number) }}
                    >
                      Settings
                    </Link>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
