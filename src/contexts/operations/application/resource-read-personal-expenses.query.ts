import type { ExpenseClaim, PersonalExpenseDraft } from '../contracts/resource-public.api.ts'

/** Read the actor's expenses and eligible payer choices from the same authorized snapshot. */
export async function readPersonalExpenses(
  subject: string,
  ports: {
    memberships: (subject: string) => Promise<ReadonlyArray<{ id: string; name: string }>>
    expenses: (
      subject: string,
    ) => Promise<ReadonlyArray<{ draft: PersonalExpenseDraft } | { claim: ExpenseClaim }>>
  },
) {
  const memberships = await ports.memberships(subject)
  const rows = await ports.expenses(subject)
  return {
    status: 'ok',
    payers: memberships
      .filter(({ id }) => id.startsWith('organization:'))
      .map(({ id, name }) => ({ id, name })),
    drafts: rows.flatMap((row) => ('draft' in row ? [row.draft] : [])),
    claims: rows.flatMap((row) => ('claim' in row ? [row.claim] : [])),
  } as const
}
