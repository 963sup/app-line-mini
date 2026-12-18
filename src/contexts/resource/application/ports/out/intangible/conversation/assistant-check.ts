export type AssistantCheck = {
  model: string
  outcome:
    | 'passed'
    | 'missing-key'
    | 'authentication'
    | 'model-unavailable'
    | 'permission'
    | 'quota'
    | 'rate-limit'
    | 'invalid-output'
    | 'unavailable'
    | 'timeout'
}

/** A fixed synthetic request. Callers cannot supply prompts, credentials or a model. */
export type CheckAssistant = (
  reserve: (maximum: number) => Promise<(actual: number) => Promise<void>>,
) => Promise<AssistantCheck>
