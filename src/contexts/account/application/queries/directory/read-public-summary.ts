import type { GovernedAccount } from '../../../domain/ownership/governed-account.ts'

export async function readPublicAccountSummary(
  id: string,
  read: (id: string) => Promise<GovernedAccount | undefined>,
) {
  const account = await read(id)
  if (account?.id !== id || account.visible !== true) return { status: 'not-found' } as const
  return { status: 'ok', title: account.name?.trim() || id } as const
}
