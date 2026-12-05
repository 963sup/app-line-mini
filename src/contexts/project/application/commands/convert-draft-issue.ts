import type { ConversionIntent, Conversion } from '../ports/out/convert-draft-issue.ts'
export async function execute(intent: ConversionIntent, allowed: boolean, convert: Conversion) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await convert(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
