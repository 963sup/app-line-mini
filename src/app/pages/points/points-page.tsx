import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { PointsLedger, usePointsWallets } from '../../features/points'
import { failureText } from '@/app/feedback/failure-text'
import type { AccountDirectoryEntry } from '../../../contexts/account/contracts/client'

/** Workspace defines the operating scope; the user's wallet selector is not a second authority. */
export function PointsPage({
  subject,
  accounts,
  selected,
  enterprise,
  legacy,
  selectWallet,
}: {
  subject: string
  accounts: readonly AccountDirectoryEntry[]
  selected?: AccountDirectoryEntry
  enterprise?: string
  legacy?: string
  selectWallet: (id: string) => void
}) {
  const wallets = usePointsWallets(subject)
  const names = Object.fromEntries(accounts.map(({ id, name }) => [id, name]))
  const organization = selected?.kind === 'Organization' ? selected : undefined
  const personal = !selected || selected.kind === 'User'
  const enterpriseId = personal
    ? (enterprise ?? wallets.data?.enterpriseIds[0])
    : selected.kind === 'Enterprise'
      ? selected.id
      : organization?.enterpriseId
  const legacyId = personal
    ? (legacy ?? (!enterpriseId ? wallets.data?.legacyOrganizationIds[0] : undefined))
    : organization && !enterpriseId
      ? organization.id
      : undefined
  const issuerId = legacyId ?? enterpriseId
  return (
    <div className="grid gap-4">
      <h1>Points</h1>
      {personal && (
        <label className="grid gap-1">
          積分帳戶
          <NativeSelect value={issuerId ?? ''} onChange={(e) => selectWallet(e.target.value)}>
            <NativeSelectOption value="" disabled>
              選擇積分帳戶
            </NativeSelectOption>
            {(wallets.data?.enterpriseIds ?? []).map((id) => (
              <NativeSelectOption key={id} value={id}>
                {names[id] ?? id}
              </NativeSelectOption>
            ))}
            {(wallets.data?.legacyOrganizationIds ?? []).map((id) => (
              <NativeSelectOption key={id} value={id}>
                {names[id] ?? id}（歷史）
              </NativeSelectOption>
            ))}
            {issuerId &&
              ![
                ...(wallets.data?.enterpriseIds ?? []),
                ...(wallets.data?.legacyOrganizationIds ?? []),
              ].includes(issuerId) && (
                <NativeSelectOption value={issuerId}>
                  {names[issuerId] ?? issuerId}
                </NativeSelectOption>
              )}
          </NativeSelect>
        </label>
      )}
      {wallets.isError && <p role="alert">{failureText(wallets.error)}</p>}
      {personal && wallets.isPending && <p role="status">載入積分帳戶…</p>}
      {organization && !enterpriseId && <p>獨立組織不可發行新積分，須先隸屬企業。</p>}
      {issuerId ? (
        <PointsLedger
          key={JSON.stringify([subject, issuerId, organization?.id, personal])}
          subject={subject}
          enterpriseId={legacyId ? undefined : enterpriseId}
          organizationId={legacyId ?? organization?.id}
          personal={personal}
          organizationNames={names}
        />
      ) : (
        !wallets.isPending && <p>目前沒有企業積分帳戶。</p>
      )}
    </div>
  )
}
