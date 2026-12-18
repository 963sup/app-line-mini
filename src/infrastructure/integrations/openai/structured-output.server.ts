import * as v from 'valibot'

export function structuredText(name: string, schema: object) {
  return { format: { type: 'json_schema', name, strict: true, schema } } as const
}

/** A completed response did not contain usable structured text. */
export class MissingStructuredOutput extends Error {}

/** 僅接受已完成回應的文字內容；拒絕或未完成的輸出不能交給來源用例採用。 */
export function parseStructuredOutput(body: unknown): unknown {
  const { output } = v.parse(
    v.object({
      status: v.literal('completed'),
      output: v.array(
        v.object({
          content: v.optional(
            v.array(v.object({ type: v.string(), text: v.optional(v.string()) })),
          ),
        }),
      ),
    }),
    body,
  )
  const fragments: Array<string> = []
  for (const item of output) {
    for (const part of item.content ?? []) {
      if (part.type !== 'output_text' || !part.text)
        throw new MissingStructuredOutput('模型未提供完整文字結果')
      fragments.push(part.text)
    }
  }
  if (!fragments.length) throw new MissingStructuredOutput('沒有模型辨識結果')
  return JSON.parse(fragments.join('\n'))
}
