import { CheckoutUpdates } from '../checkout-updates-content'
import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { PointsLedger, usePointsWallets } from '../../../../features/points'
import { failureText } from '@/app/feedback/failure-text'
import type { AccountDirectoryEntry } from '../../../../../contexts/governance/organization/contracts/client'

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
  accounts: ReadonlyArray<AccountDirectoryEntry>
  selected?: AccountDirectoryEntry
  enterprise?: string
  legacy?: string
  selectWallet: (id: string) => void
}) {
  const names = Object.fromEntries(accounts.map(({ id, name }) => [id, name]))
  const organization = selected?.kind === 'Organization' ? selected : undefined
  const personal = !selected || selected.kind === 'User'
  const wallets = usePointsWallets(subject, personal ? 'load' : 'off')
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
      <h1>{m.points()}</h1>
      {personal && (
        <label className="grid gap-1">
          {m.points_account()}
          <NativeSelect value={issuerId ?? ''} onChange={(e) => selectWallet(e.target.value)}>
            <NativeSelectOption value="" disabled>
              {m.select_points_account()}
            </NativeSelectOption>
            {(wallets.data?.enterpriseIds ?? []).map((id) => (
              <NativeSelectOption key={id} value={id}>
                {names[id] ?? id}
              </NativeSelectOption>
            ))}
            {(wallets.data?.legacyOrganizationIds ?? []).map((id) => (
              <NativeSelectOption key={id} value={id}>
                {m.historical_account_name({ name: names[id] ?? id })}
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
      {personal && wallets.isError && <p role="alert">{failureText(wallets.error)}</p>}
      {personal && wallets.isPending && <p role="status">{m.loading_points_account()}</p>}
      {organization && !enterpriseId && <p>{m.independent_org_cannot_issue()}</p>}
      {issuerId ? (
        <PointsLedger
          key={JSON.stringify([subject, issuerId, organization?.id, personal])}
          subject={subject}
          enterpriseId={legacyId ? undefined : enterpriseId}
          organizationId={legacyId ?? organization?.id}
          personal={personal}
          renderCheckout={(id, transactionId) => (
            <CheckoutUpdates
              subject={subject}
              enterpriseId={enterpriseId}
              ids={[id]}
              transactionId={transactionId}
            />
          )}
          organizationNames={names}
        />
      ) : (
        !wallets.isPending && <p>{m.no_enterprise_points_accounts()}</p>
      )}
    </div>
  )
}
