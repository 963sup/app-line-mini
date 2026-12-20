import { labelOptions } from '../label/repository-labels.view'
import { milestoneOptions } from '../milestone/repository-milestones.view'
import { useRepository } from '../repository-use-repository.model'
import { useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import type {
  Issue,
  IssueEvidence,
  IssueRelation,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { relationAnswer } from './repository-relation-answers.model'
import type { Question } from './repository-relation-answers.model'

const questions = {
  all: m.graph_all,
  upstream: m.graph_upstream,
  downstream: m.graph_downstream,
  children: m.graph_children,
  parent: m.graph_parent,
} satisfies Record<Question, () => string>
const size = 8

/** Arrowheads identify the target. Switching the central issue is normal, reauthorized navigation. */
export function WorkGraph({
  subject,
  issue,
  renderRelation,
  renderEvidence,
}: {
  subject: string
  issue: Issue
  renderRelation: (edge: IssueRelation) => ReactNode
  renderEvidence?: (file: IssueEvidence) => ReactNode
}) {
  const [open, toggle] = useState(false)
  const [question, ask] = useState<Question>('all')
  const [page, setPage] = useState(0)
  const edges = relationAnswer(issue, question)
  const last = Math.max(0, Math.ceil(edges.length / size) - 1)
  const current = Math.min(page, last)
  const source = issue.sourceBlock
  return (
    <details
      onToggle={(event) => toggle(event.currentTarget.open)}
      className="min-w-0 rounded-lg border p-3 text-sm"
    >
      <summary className="cursor-pointer font-semibold">{m.graph_title()}</summary>
      {open && (
        <>
          <div className="mt-3 flex flex-wrap gap-1">
            {(Object.keys(questions) as Array<Question>).map((key) => (
              <Button
                type="button"
                key={key}
                className="h-auto whitespace-normal"
                size="sm"
                variant={key === question ? 'default' : 'outline'}
                aria-pressed={question === key}
                onClick={() => {
                  ask(key)
                  setPage(0)
                }}
              >
                {questions[key]()}
              </Button>
            ))}
          </div>
          <p className="my-2 text-xs text-muted-foreground">{m.graph_scope()}</p>
          <div className="mx-auto max-w-72 rounded-md bg-primary p-2 text-center break-words text-primary-foreground">
            #{issue.number} {issue.title}
          </div>
          <div className="ml-3 border-l pl-3">
            {question === 'all' && <Classifications subject={subject} issue={issue} />}
            {question === 'all' && source && (
              <div className="py-2 break-all">
                <strong>{m.source()} ↑</strong> {source.branch} · {source.documentId} ·{' '}
                {source.blockId} @ {source.commitId}
              </div>
            )}
            {question === 'all' &&
              renderEvidence &&
              issue.evidence?.map((file) => (
                <div className="py-1 break-all" key={file.revisionId}>
                  {m.issue_evidence()} ↓ {renderEvidence(file)}
                </div>
              ))}
            <p role="status" className="py-2">
              {edges.length ? questions[question]() + ' · ' + edges.length : m.graph_empty()}
            </p>
            <ul className="grid gap-2">
              {edges.slice(current * size, (current + 1) * size).map((edge) => (
                <li
                  className="relative rounded-md border bg-muted/40 p-2 break-words before:absolute before:top-1/2 before:-left-3 before:w-3 before:border-t"
                  key={[edge.repositoryId, edge.number, edge.kind, edge.incoming].join('/')}
                >
                  <span className="block text-xs text-muted-foreground">
                    {edge.incoming ? '↑ ' : '↓ '}
                    {edge.kind === 'blocks'
                      ? edge.incoming
                        ? m.blocked_by()
                        : m.blocks()
                      : edge.incoming
                        ? m.parent_issue()
                        : m.sub_issue()}{' '}
                    ·{' '}
                    {edge.closeReason === undefined
                      ? m.graph_unknown()
                      : edge.closeReason === null
                        ? m.graph_open()
                        : m.graph_closed()}
                  </span>
                  <div className="underline">{renderRelation(edge)}</div>
                </li>
              ))}
            </ul>
          </div>
          {last > 0 && (
            <div className="mt-2 flex items-center justify-between">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!current}
                onClick={() => setPage(current - 1)}
              >
                {m.matrix_prev()}
              </Button>
              {current + 1} / {last + 1}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={current === last}
                onClick={() => setPage(current + 1)}
              >
                {m.matrix_next()}
              </Button>
            </div>
          )}
        </>
      )}
    </details>
  )
}

/** Observe the two existing assignment panels. These observers never initiate another fetch. */
function Classifications({ subject, issue }: { subject: string; issue: Issue }) {
  const scope = { subject, repositoryId: issue.repositoryId }
  const repo = useRepository()
  const labels = repo.useView('labels', {
    ...labelOptions(scope, { kind: 'issue', id: issue.id }),
    enabled: false,
  })
  const milestones = repo.useView('milestones', {
    ...milestoneOptions(scope, issue.id),
    enabled: false,
  })
  const current =
    milestones.isSuccess &&
    milestones.fetchStatus === 'idle' &&
    milestones.data.find((item) => item.assigned)
  return (
    <div className="flex flex-wrap gap-1 pt-2">
      {labels.isSuccess &&
        labels.fetchStatus === 'idle' &&
        labels.data
          .filter((item) => item.assigned)
          .map((item) => (
            <span key={item.id} className="rounded border px-2 break-all">
              {m.issue_labels()} · {item.name}
            </span>
          ))}
      {current && (
        <span className="rounded border px-2 break-all">
          {m.milestone()} · {current.title}
        </span>
      )}
    </div>
  )
}
