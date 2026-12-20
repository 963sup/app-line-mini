import { permitsOwnerAction } from './organization-ownership.policy.ts'
import type { OwnershipFacts } from './organization-ownership.policy.ts'
import type { GovernedAccount } from './organization-account-governed-account.entity.ts'
import type { Organization } from './organization-account-organization.entity.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type Admission = {
  action: 'admission'
  accountId: string
  enterpriseId: string
  expectedVersion: number
} & (
  | { operation: 'invite' | 'resend' | 'cancel' | 'approve' | 'confirm' }
  | { operation: 'transfer'; sourceId: string }
)

export type AdmissionPatch = Pick<Organization, 'enterpriseId' | 'linkedTeams' | 'invitations'>
type Decision =
  | { status: 'save'; patch: AdmissionPatch }
  | { status: 'forbidden' | 'conflict' | 'invalid' }

export function decideAdmission(
  subject: string,
  input: Admission,
  org: GovernedAccount | undefined,
  target: GovernedAccount | undefined,
  source: GovernedAccount | undefined,
  restrict?: (subject: string, facts: OwnershipFacts) => boolean,
): Decision {
  const forbidden = { status: 'forbidden' } as const
  const conflict = { status: 'conflict' } as const
  const { operation, expectedVersion, enterpriseId } = input
  if (
    target?.kind !== 'Enterprise' ||
    target.id !== enterpriseId ||
    org?.kind !== 'Organization' ||
    org.id !== input.accountId
  )
    return forbidden
  if (!permitsOwnerAction(subject, operation === 'approve' ? org : target, restrict))
    return forbidden
  if (
    operation === 'transfer' &&
    (source?.kind !== 'Enterprise' ||
      source.id !== input.sourceId ||
      !permitsOwnerAction(subject, source, restrict) ||
      org.enterpriseId !== source.id)
  )
    return forbidden
  // An inviter has only inspected the enterprise. Subsequent commands use the invitation's organization snapshot.
  if (
    expectedVersion !== (operation === 'invite' ? target.version : org.version) ||
    !canAdvanceVersion(org.version)
  )
    return conflict
  const join: Decision = {
    status: 'save',
    patch: { enterpriseId, linkedTeams: [], invitations: [] },
  }
  if (operation === 'transfer')
    return enterpriseId === input.sourceId ? { status: 'invalid' } : join
  if (org.enterpriseId) return conflict
  const all = org.invitations ?? []
  const current = all.find((i) => i.enterpriseId === enterpriseId)
  const others = all.filter((i) => i.enterpriseId !== enterpriseId)
  const update = (invitations: Organization['invitations']): Decision => ({
    status: 'save',
    patch: { invitations },
  })
  if (operation === 'invite')
    return current ? conflict : update([...others, { enterpriseId, delivery: 1 }])
  if (!current) return conflict
  if (operation === 'confirm') {
    if (!current.approvedBy) return conflict
    return permitsOwnerAction(current.approvedBy, org, restrict) ? join : forbidden
  }
  if (current.approvedBy && permitsOwnerAction(current.approvedBy, org, restrict)) return conflict
  if (operation === 'cancel') return update(others)
  if (operation === 'approve') return update([...others, { ...current, approvedBy: subject }])
  return update([...others, { enterpriseId, delivery: current.delivery + 1 }])
}

export type AffiliationRow = {
  id: string
  version: number
  delivery?: number
  operations: Array<Exclude<Admission['operation'], 'invite'>>
}
export function affiliationRows(
  owner: GovernedAccount,
  related: Array<Organization>,
  restrict?: (subject: string, facts: OwnershipFacts) => boolean,
): Array<AffiliationRow> {
  const rows: Array<AffiliationRow> = []
  for (const org of owner.kind === 'Organization' ? [owner] : related) {
    if (org.enterpriseId) {
      if (owner.kind === 'Enterprise' && org.enterpriseId === owner.id)
        rows.push({ id: org.id, version: org.version, operations: ['transfer'] })
      continue
    }
    for (const invite of org.invitations ?? []) {
      const incoming = owner.kind === 'Organization'
      if (!incoming && invite.enterpriseId !== owner.id) continue
      const approved = invite.approvedBy && permitsOwnerAction(invite.approvedBy, org, restrict)
      rows.push({
        id: incoming ? invite.enterpriseId : org.id,
        version: org.version,
        delivery: invite.delivery,
        operations: incoming
          ? approved
            ? []
            : ['approve']
          : approved
            ? ['confirm']
            : ['resend', 'cancel'],
      })
    }
  }
  return rows
}

/** Removing an approving Owner permanently withdraws their consent, even on reappointment. */
export function retainedApprovals(current: GovernedAccount, next: OwnershipFacts) {
  if (current.kind !== 'Organization' || !current.invitations?.length) return {}
  return {
    invitations: current.invitations.map((i) =>
      i.approvedBy && !permitsOwnerAction(i.approvedBy, next)
        ? { enterpriseId: i.enterpriseId, delivery: i.delivery }
        : i,
    ),
  }
}
