import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const scope = resourceFields(input, ['subject', 'id', 'ownerId'])
  if (
    !input ||
    typeof input !== 'object' ||
    !('version' in input) ||
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < 0 ||
    input.version >= 2147483647 ||
    !('visible' in input) ||
    typeof input.visible !== 'boolean'
  )
    throw Error('需要可見性及當前版本')
  return { ...scope, version: input.version, visible: input.visible }
}
