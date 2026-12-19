import type {
  ItemArchiveIntent,
  SetItemArchived,
} from '../../ports/out/project-item/set-item-archived.ts'

export async function setItemArchived(
  intent: ItemArchiveIntent,
  allowed: boolean,
  write: SetItemArchived,
) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
