import { isInputRecord } from '../../../core/operation/operation-record.core.ts'

/** Only the current route identifies the target. Require a single strong version. */
export function removalPrecondition(request: Request, body: unknown) {
  if (!isInputRecord(body) || Object.keys(body).length) throw Error('Unexpected removal body')
  const match = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('if-match') ?? '')
  if (!match) throw Error('Missing resource version')
  return Number(match[1])
}
