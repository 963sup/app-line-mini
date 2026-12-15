import { createHighlighter } from '@tanstack/highlight/core'
import { js } from '@tanstack/highlight/languages/js'
import { json } from '@tanstack/highlight/languages/json'
import { shell } from '@tanstack/highlight/languages/shell'
import { ts } from '@tanstack/highlight/languages/ts'
import { createTanStackMarkdownHighlighter } from '@tanstack/highlight/markdown'
import { Suspense, lazy } from 'react'

const Markdown = lazy(() =>
  import('@tanstack/markdown/react').then(({ Markdown: MarkdownComponent }) => ({
    default: MarkdownComponent,
  })),
)
const highlight = createTanStackMarkdownHighlighter(
  createHighlighter({ languages: [js, ts, json, shell] }),
)
/** Render repository Markdown with the existing restrictive link and HTML policy. */
export function RepositoryMarkdown({ content, label }: { content: string; label: string }) {
  return (
    <article
      aria-label={label}
      className="grid min-w-0 gap-3 break-words [&_a]:underline [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:whitespace-pre-line [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc [&_ul]:ps-6 [&_.th-keyword]:text-violet-700 dark:[&_.th-keyword]:text-violet-300 [&_.th-string]:text-green-800 dark:[&_.th-string]:text-green-300 [&_.th-comment]:text-muted-foreground"
    >
      <Suspense fallback={<p className="whitespace-pre-wrap">{content}</p>}>
        <Markdown
          allowHtml={false}
          frontmatter={false}
          headingIds={false}
          highlighter={highlight}
          urlTransform={(_url, kind, defaultUrl) =>
            kind === 'link' && defaultUrl && /^https?:\/\//i.test(defaultUrl) ? defaultUrl : null
          }
        >
          {content}
        </Markdown>
      </Suspense>
    </article>
  )
}
