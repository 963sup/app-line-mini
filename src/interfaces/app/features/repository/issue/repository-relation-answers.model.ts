import type {
  Issue,
  IssueRelation,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

export type Question = 'all' | 'upstream' | 'downstream' | 'children' | 'parent'

/** A single authorized snapshot. Never follow edges or infer open state from absent data. */
export function relationAnswer(
  issue: Pick<Issue, 'relations' | 'closeReason'>,
  question: Question,
): Array<IssueRelation> {
  const edges = issue.relations ?? []
  if (question === 'all') return edges
  if (question === 'children' || question === 'parent')
    return edges.filter(
      (edge) => edge.kind === 'sub-issue' && edge.incoming === (question === 'parent'),
    )
  return edges.filter(
    (edge) =>
      edge.kind === 'blocks' &&
      edge.incoming === (question === 'upstream') &&
      issue.closeReason === null &&
      edge.closeReason === null,
  )
}
