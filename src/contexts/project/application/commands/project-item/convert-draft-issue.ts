import type {
  Conversion,
  ConversionIntent,
} from '../../ports/out/project-item/convert-draft-issue.ts'

export async function convertDraftIssue(
  intent: ConversionIntent,
  allowed: boolean,
  convert: Conversion,
) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await convert(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
