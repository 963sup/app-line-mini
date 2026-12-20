/** The source decides authorization. Never invoke the conditional writer on denial. */
export async function commitAuthorized<T>(
  command: T,
  allowed: boolean,
  save: (command: T) => Promise<boolean>,
) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
