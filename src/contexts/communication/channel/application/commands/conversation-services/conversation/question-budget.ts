/** One authorized attempt pays for query embedding and generation, including lexical fallback. */
export function questionBudget(reserve: (characters: number) => Promise<boolean>) {
  let decision: Promise<boolean> | undefined
  return async (characters: number) => {
    decision ??= reserve(characters)
    if (!(await decision)) throw Error('問答額度或授權已失效')
  }
}
