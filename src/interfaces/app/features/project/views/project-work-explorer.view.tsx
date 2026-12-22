import { NativeSelect } from '@/interfaces/shadcn/components/ui/native-select'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { useProjectList } from '../project/project-queries.model'

import { selectProjectItems } from './project-select-project-items.model'
import { traceWork } from './project-trace-work.model'
import type { Direction } from './project-trace-work.model'
import type { IssueProjectItem } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { askWork, evidenceGroups } from './project-work-question.model'

export type GraphScope = { subject: string; ownerId: string; projectNumber: number }
type Render = (item: IssueProjectItem) => ReactNode
const directions = {
  upstream: m.graph_upstream,
  downstream: m.graph_downstream,
  parent: m.graph_parent,
  children: m.graph_children,
}
const pageSize = 8

/** Mount only on explicit expansion. Reject cached answers on failure and during revalidation. */
export function WorkExplorer({
  scope,
  viewId,
  renderItem,
}: {
  scope: GraphScope
  viewId: string
  renderItem: Render
}) {
  const query = useProjectList(scope.subject, scope.ownerId, {
    projectNumber: scope.projectNumber,
    graph: true,
  })
  const reading = query.fetchStatus !== 'idle'
  const project =
    query.isSuccess && !reading
      ? query.data.projects.find((p) => p.number === scope.projectNumber)
      : undefined
  const view = project?.views?.find((v) => v.id === viewId && v.layout === 'matrix')
  const items =
    project && view
      ? selectProjectItems(project.items, view).filter((item) => item.kind === 'issue')
      : []
  return (
    <div className="grid min-w-0 gap-2 py-2 text-sm">
      <p className="text-muted-foreground">{m.explore_scope()}</p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={reading}
        onClick={() => void query.refetch()}
      >
        {m.explore_refresh()}
      </Button>
      {query.isPending || reading ? (
        <p role="status">{m.loading()}</p>
      ) : query.isError || !view ? (
        <p role="alert">{m.explore_error()}</p>
      ) : !items.length ? (
        <p role="status">{m.explore_missing()}</p>
      ) : items.some((item) => !item.graph) ? (
        <p role="alert">{m.explore_limit()}</p>
      ) : (
        <Questions items={items} renderItem={renderItem} />
      )}
    </div>
  )
}

function caption(item: IssueProjectItem) {
  return [item.repositoryName + ' #' + item.number, item.workPosition?.labelName, item.title]
    .filter(Boolean)
    .join(' · ')
}

function Questions({ items, renderItem }: { items: Array<IssueProjectItem>; renderItem: Render }) {
  const [resource, selectResource] = useState('')
  const groups = useMemo(() => evidenceGroups(items), [items])
  const group = groups.get(resource)
  const [draft, edit] = useState('')
  const [question, ask] = useState('')
  const [root, choose] = useState('')
  const [direction, change] = useState<Direction>('upstream')
  const [page, turn] = useState(0)
  const result = question
    ? askWork(items, question)
    : root
      ? { status: 'ok' as const, ...traceWork(items, [root], direction) }
      : group
        ? { status: 'ok' as const, paths: group.items.map((item) => [item]), truncated: false }
        : undefined
  const choices = result?.status === 'ambiguous' ? result.choices : (group?.items ?? items)
  const reverse = !!question || direction === 'upstream' || direction === 'parent'
  const paths = result?.status === 'ok' ? result.paths : []
  const last = Math.ceil(paths.length / pageSize) - 1
  const start = Math.max(0, Math.min(page, last)) * pageSize
  function submit(value: string) {
    selectResource('')
    edit(value)
    ask(value.trim())
    choose('')
    change('upstream')
    turn(0)
  }
  return (
    <>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          submit(draft)
        }}
      >
        <Input
          aria-label={m.explore_ask()}
          placeholder={m.explore_example()}
          value={draft}
          maxLength={180}
          onChange={(event) => edit(event.target.value)}
        />
        <Button type="submit" disabled={!draft.trim()}>
          {m.explore_ask()}
        </Button>
      </form>
      <div className="grid gap-1">
        {[m.explore_example(), m.explore_sites(), m.explore_progress()].map((example) => (
          <button
            key={example}
            type="button"
            className="text-left underline"
            onClick={() => submit(example)}
          >
            {example}
          </button>
        ))}
      </div>
      {result && result.status !== 'ok' && (
        <p role="status">
          {{ syntax: m.explore_syntax, missing: m.explore_missing, ambiguous: m.explore_ambiguous }[
            result.status
          ]()}
        </p>
      )}
      {groups.size > 0 && (
        <NativeSelect
          aria-label={m.explore_evidence()}
          className="w-full min-w-0"
          value={resource}
          onChange={(event) => {
            submit('')
            selectResource(event.target.value)
          }}
        >
          <option value="">{m.explore_evidence()}</option>
          {[...groups].map(([key, entry]) => (
            <option value={key} key={key}>
              {entry.label} ({entry.items.length})
            </option>
          ))}
        </NativeSelect>
      )}
      <NativeSelect
        className="w-full min-w-0"
        aria-label={m.explore_choose()}
        value={root}
        onChange={(event) => {
          choose(event.target.value)
          ask('')
          edit('')
          turn(0)
        }}
      >
        <option value="">{m.explore_choose()}</option>
        {choices.map((item) => (
          <option key={item.issueId} value={item.issueId}>
            {caption(item)}
          </option>
        ))}
      </NativeSelect>
      {root && (
        <NativeSelect
          className="w-full"
          aria-label={m.explore_direction()}
          value={direction}
          onChange={(event) => {
            change(event.target.value as Direction)
            turn(0)
          }}
        >
          {Object.entries(directions).map(([value, title]) => (
            <option key={value} value={value}>
              {title()}
            </option>
          ))}
        </NativeSelect>
      )}
      {result?.status === 'ok' && (
        <>
          {result.truncated && <p role="alert">{m.explore_truncated()}</p>}
          {!paths.length && !result.truncated && <p role="status">{m.explore_empty()}</p>}
          {last > 0 && (
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" disabled={!start} onClick={() => turn(page - 1)}>
                {m.matrix_prev()}
              </Button>
              {start + 1}–{Math.min(start + pageSize, paths.length)} / {paths.length}
              <Button
                type="button"
                size="sm"
                disabled={page >= last}
                onClick={() => turn(page + 1)}
              >
                {m.matrix_next()}
              </Button>
            </div>
          )}
          <ul className="grid gap-2">
            {paths.slice(start, start + pageSize).map((path) => (
              <li
                className="rounded-md bg-muted p-2"
                key={JSON.stringify(path.map((item) => item.issueId))}
              >
                {(reverse ? [...path].reverse() : path).map((item, index) => (
                  <div key={item.issueId} className="break-all">
                    {index > 0 && (
                      <strong>
                        {direction === 'parent' || direction === 'children'
                          ? m.explore_child()
                          : m.explore_blocks()}{' '}
                        ↓{' '}
                      </strong>
                    )}
                    <span>
                      {item.repositoryName} #{item.number} · {item.workPosition?.labelName}{' '}
                    </span>
                    <span className="underline">{renderItem(item)}</span>
                    {item.milestone && (
                      <p>
                        {item.milestone.title} · {item.milestone.state}
                      </p>
                    )}
                    {item.graph?.source && (
                      <details>
                        <summary className="cursor-pointer">{m.explore_source()}</summary>
                        {item.graph.source.branch} · {item.graph.source.commitId} ·{' '}
                        {item.graph.source.documentId} · {item.graph.source.blockId}
                      </details>
                    )}
                    {item.graph?.evidence.map((proof) => (
                      <p key={proof.revisionId} title={proof.revisionId}>
                        {proof.title} · v{proof.version}
                      </p>
                    ))}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
