import * as v from 'valibot'
import type {
  AssistantCheck,
  CheckAssistant,
} from '../../../contexts/communication/contracts/channel-public.api.ts'

type Probe = (
  reserve: Parameters<CheckAssistant>[0],
) => Promise<
  | { model: string; output: unknown }
  | { model: string; failure: Exclude<AssistantCheck['outcome'], 'passed'> }
>

/** Only the exact answer to the fixed synthetic check can establish readiness. */
export function assistantCheck(probe: Probe): CheckAssistant {
  return async (reserve) => {
    const result = await probe(reserve)
    if ('failure' in result) return { model: result.model, outcome: result.failure }
    return {
      model: result.model,
      outcome: v.is(v.strictObject({ answer: v.literal(5) }), result.output)
        ? 'passed'
        : 'invalid-output',
    }
  }
}
