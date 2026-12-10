import { requestOpenAI } from './request.server.ts'

/** 群組 AI 工作共用不保存輸入的結構化回應傳輸。 */
export async function structuredResponse(
  name: string,
  instructions: string,
  input: unknown,
  schema: object,
) {
  const response = await requestOpenAI('responses', {
    model: 'gpt-4.1-mini',
    store: false,
    instructions,
    input: JSON.stringify(input),
    text: { format: { type: 'json_schema', name, strict: true, schema } },
  })
  const result = (await response.json()) as {
    output?: { content?: { type: string; text?: string }[] }[]
  }
  const text = result.output
    ?.flatMap((item) => item.content ?? [])
    .find((item) => item.type === 'output_text')?.text
  if (!text) throw new Error('摘要提供者未回傳結果')
  return JSON.parse(text) as unknown
}
