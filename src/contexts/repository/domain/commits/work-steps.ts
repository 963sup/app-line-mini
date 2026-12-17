export const workKinds = ['work', 'mixed', 'cost', 'attribute', 'unknown'] as const
export type StepPreview = { kind: (typeof workKinds)[number]; steps: Array<string> }

// Normalize labels only. Indexes in normalized text cannot locate a literal span in the source.
export function workName(text: string) {
  const [title, ...fields] = text.split('·')
  const name = [title]
  for (const field of fields) {
    if (/^(?:單位|數量|unit|quantity)(?=\s|$|:)/iu.test(field.normalize('NFKC').trimStart())) break
    name.push(field)
  }
  return name.join('·').trim()
}

/** Only literal action spans are admissible. Never promote accounting metadata to a step. */
export function reviewSteps(text: string, candidate: StepPreview): StepPreview | undefined {
  const { kind, steps } = candidate
  if (kind !== 'work' && kind !== 'mixed') return { kind, steps: [] }
  const name = workName(text)
  if (
    /^(?:利潤|毛利|小計|總計|合計|單位|數量|profit|quantity|unit)(?:$|[\s:·])/iu.test(
      name.normalize('NFKC'),
    )
  )
    return { kind: 'unknown', steps: [] }
  if (steps.some((step) => !name.includes(step))) return
  const actions = steps.filter(
    (step) =>
      !/(?:利潤|毛利|總計|小計|合計|單位|數量|費用|金額|單價|^(?:amount|total)$|\b(?:profit|unit|quantity|subtotal|cost)\b)/iu.test(
        step.normalize('NFKC'),
      ),
  )
  return { kind, steps: [...new Set(actions)] }
}
