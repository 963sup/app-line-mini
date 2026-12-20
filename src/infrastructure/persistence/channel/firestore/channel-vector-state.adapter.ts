export const vectorModel = 'text-embedding-3-small'
export const vectorKey = vectorModel + ':512:v1'
export function currentVector(
  policy: string,
  expected: string,
  version: number,
  indexed: unknown,
  key: unknown,
) {
  return policy === expected && indexed === version && key === vectorKey
}
