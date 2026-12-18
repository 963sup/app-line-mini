import { isValiError } from 'valibot'
import { meteredResponse, outputLimit } from './conversation-cost.server.ts'
import type { ReserveCost } from './conversation-cost.server.ts'
import {
  MissingStructuredOutput,
  parseStructuredOutput,
  structuredText,
} from './structured-output.server.ts'
import { requestOpenAI } from './request.server.ts'

export const conversationModel = 'gpt-4.1-mini'

/** 群組 AI 工作共用不保存輸入的結構化回應傳輸。 */
export async function structuredResponse(
  name: string,
  instructions: string,
  input: unknown,
  schema: object,
  reserve?: ReserveCost,
) {
  const response = await meteredResponse(reserve, 0, () =>
    requestOpenAI('responses', {
      ...(reserve && { max_output_tokens: outputLimit }),
      model: conversationModel,
      store: false,
      instructions,
      input: JSON.stringify(input),
      text: structuredText(name, schema),
    }),
  )
  return parseStructuredOutput(await response.json())
}

export function invalidStructuredOutput(error: unknown) {
  return (
    error instanceof MissingStructuredOutput || error instanceof SyntaxError || isValiError(error)
  )
}
