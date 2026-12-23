import * as m from '@/interfaces/app/i18n/generated/messages.js'

/** Only identities disclosed by the current detail. Pending review requests are not activity. */
export function Participants({
  author,
  authorName,
  actors,
}: {
  author?: string
  authorName?: string
  actors: ReadonlyArray<string | undefined>
}) {
  const ids = [...new Set([author, ...actors].filter((id): id is string => !!id))]
  return (
    <section
      className="flex flex-wrap items-center gap-2 text-sm"
      aria-label={m.repo_participants()}
    >
      {author && (
        <span className="break-all font-medium">
          {m.author_label()} {authorName ? '@' + authorName : author}
        </span>
      )}
      <details className="min-w-0">
        <summary className="cursor-pointer text-muted-foreground">
          {m.repo_participants()} ({ids.length})
        </summary>
        <ul className="mt-2 flex flex-wrap gap-2">
          {ids.map((id) => (
            <li key={id} className="rounded-full border px-2 py-0.5 break-all">
              {id === author && authorName ? '@' + authorName : id}
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
