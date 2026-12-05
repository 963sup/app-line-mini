import type { RelationIntent, WriteRelation } from '../ports/out/manage-issue-relations.ts'
export async function execute(
  intent: RelationIntent,
  canManageSource: boolean,
  canManageTarget: boolean,
  write: WriteRelation,
) {
  if (!canManageSource || (intent.kind === 'sub-issue' && !canManageTarget))
    return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
