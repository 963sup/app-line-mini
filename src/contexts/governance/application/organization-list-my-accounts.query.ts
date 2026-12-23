import { canEnterAccount } from '../domain/organization-membership-access-directory.policy.ts'
import { enterpriseMembershipSources } from '../domain/organization-account-effective-membership.policy.ts'
import type { AccountDirectory } from '../ports/outbound/organization-list-my-accounts.out-port.ts'
import type { AccountDirectoryEntry } from '../contracts/organization-public.api.ts'

/** Expose affiliations only when both accounts are visible. Never return roster evidence. */
async function visibleAccounts(subject: string, directory: AccountDirectory) {
  const personal = await directory.personalAccount(subject)
  if (!personal) return []
  const accounts: Array<AccountDirectoryEntry> = [
    { id: subject, name: personal.displayName || '個人帳戶', kind: 'User' },
  ]
  const memberships = (await directory.memberships(subject)).filter(
    (row) =>
      canEnterAccount(subject, row.memberId) &&
      (!directory.canEnterAccount || directory.canEnterAccount(subject, row.memberId)),
  )
  const sources = enterpriseMembershipSources(subject, memberships)
  const visible = new Set(memberships.map((row) => row.id))
  for (const row of memberships) {
    accounts.push({
      id: row.id,
      name: row.name,
      kind: row.kind,
      ...(row.kind === 'Enterprise' && { hasOrganizationMembership: sources.has(row.id) }),
      ...(row.enterpriseId && visible.has(row.enterpriseId) && { enterpriseId: row.enterpriseId }),
      ...(row.isOwner && { isOwner: true }),
      ...(row.viaEnterpriseTeam && { viaEnterpriseTeam: true }),
      ...(row.kind === 'Organization' &&
        row.teamCreationVersion !== undefined && {
          teamCreationVersion: row.teamCreationVersion,
          membersCanCreateTeams: row.membersCanCreateTeams,
        }),
      ...(row.canCreateEnterprise && { canCreateEnterprise: true }),
    })
  }
  return accounts
}

/** Reject stale selections before disclosing the directory or reading teams of an inaccessible account. */
export async function listMyAccounts(
  subject: string,
  input: { accountId?: string; teamId?: string },
  directory: AccountDirectory,
) {
  const accounts = await visibleAccounts(subject, directory)
  if (input.accountId && !accounts.some((account) => account.id === input.accountId))
    return { status: 'forbidden' } as const
  const listedNames: Array<string> = []
  const teams =
    input.accountId && input.accountId !== subject
      ? await directory.listTeams(subject, input.accountId, (name) => listedNames.push(name))
      : []
  if (input.teamId && !teams.some((team) => team.id === input.teamId))
    return { status: 'forbidden' } as const
  return { status: 'ok', accounts, teams, ...(listedNames.length && { listedNames }) } as const
}
